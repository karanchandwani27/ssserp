from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import uuid
import logging
import bcrypt
import jwt
from datetime import datetime, timezone, timedelta, date
from typing import List, Optional, Literal
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Query
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, ConfigDict, EmailStr

# ---------- Setup ----------
MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALG = "HS256"
JWT_EXP_DAYS = 7

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI(title="SSS Trading Business Management")
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger("sss")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id() -> str:
    return str(uuid.uuid4())


# ---------- Auth ----------
def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()


def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except Exception:
        return False


def create_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(days=JWT_EXP_DAYS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


async def get_current_user(request: Request) -> dict:
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated")
    token = auth[7:]
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")
    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


@api.post("/auth/login")
async def login(data: LoginRequest):
    user = await db.users.find_one({"email": data.email.lower()})
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_token(user["id"], user["email"])
    return {
        "token": token,
        "user": {"id": user["id"], "email": user["email"], "name": user.get("name", "Owner")},
    }


@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return user


@api.post("/auth/logout")
async def logout(user: dict = Depends(get_current_user)):
    return {"ok": True}


class UpdateCredentialsRequest(BaseModel):
    current_password: str
    new_email: Optional[EmailStr] = None
    new_password: Optional[str] = None
    business_name: Optional[str] = None


@api.post("/auth/update-credentials")
async def update_credentials(data: UpdateCredentialsRequest, user: dict = Depends(get_current_user)):
    full = await db.users.find_one({"id": user["id"]})
    if not full or not verify_password(data.current_password, full["password_hash"]):
        raise HTTPException(401, "Current password is incorrect")
    updates = {}
    if data.new_email and data.new_email.lower() != full["email"]:
        exists = await db.users.find_one({"email": data.new_email.lower()})
        if exists:
            raise HTTPException(400, "Email already in use")
        updates["email"] = data.new_email.lower()
    if data.new_password:
        if len(data.new_password) < 6:
            raise HTTPException(400, "Password must be at least 6 characters")
        updates["password_hash"] = hash_password(data.new_password)
    if data.business_name is not None:
        await db.settings.update_one({"key": "business_name"}, {"$set": {"value": data.business_name}}, upsert=True)
    if updates:
        await db.users.update_one({"id": user["id"]}, {"$set": updates})
    return {"ok": True, "email": updates.get("email", full["email"])}


# ---------- Models ----------
class Godown(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    name: str
    location: str = ""
    capacity: float = 0
    created_at: str = Field(default_factory=now_iso)


class GodownIn(BaseModel):
    name: str
    location: str = ""
    capacity: float = 0


class StockEntry(BaseModel):
    godown_id: str
    quantity: float = 0


class Product(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    name: str
    category: str = "General"
    unit: str = "pcs"
    min_stock: float = 0
    wholesale_price: float = 0
    semi_wholesale_price: float = 0
    retail_price: float = 0
    stock_by_godown: dict = Field(default_factory=dict)  # {godown_id: qty}
    created_at: str = Field(default_factory=now_iso)


class ProductIn(BaseModel):
    name: str
    category: str = "General"
    unit: str = "pcs"
    min_stock: float = 0
    wholesale_price: float = 0
    semi_wholesale_price: float = 0
    retail_price: float = 0
    stock_by_godown: dict = Field(default_factory=dict)


class Customer(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    name: str
    phone: str = ""
    address: str = ""
    outstanding: float = 0
    created_at: str = Field(default_factory=now_iso)


class CustomerIn(BaseModel):
    name: str
    phone: str = ""
    address: str = ""
    opening_balance: float = 0  # positive = customer owes us


class SupplierIn(BaseModel):
    name: str
    phone: str = ""
    address: str = ""
    opening_balance: float = 0  # positive = we owe supplier


class Supplier(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    name: str
    phone: str = ""
    address: str = ""
    payable: float = 0
    created_at: str = Field(default_factory=now_iso)


class Employee(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    name: str
    phone: str = ""
    joining_date: str
    monthly_salary: float = 0
    created_at: str = Field(default_factory=now_iso)


class EmployeeIn(BaseModel):
    name: str
    phone: str = ""
    joining_date: str
    monthly_salary: float = 0


class AttendanceIn(BaseModel):
    employee_id: str
    date: str  # YYYY-MM-DD
    status: Literal["Present", "Absent", "Half Day"]


class LineItem(BaseModel):
    product_id: str
    quantity: float
    unit: str = "pcs"
    price: float  # purchase_price for purchase, selling_price for sale
    godown_id: str


class PurchaseIn(BaseModel):
    supplier_id: str
    items: List[LineItem]
    freight: float = 0
    remarks: str = ""
    purchase_date: str = Field(default_factory=lambda: date.today().isoformat())
    paid: bool = False


class SaleIn(BaseModel):
    customer_id: str
    items: List[LineItem]
    freight: float = 0
    payment_mode: Literal["Cash", "Credit", "Online"]
    sale_date: str = Field(default_factory=lambda: date.today().isoformat())
    remarks: str = ""


class OrderIn(BaseModel):
    customer_id: str
    items: List[LineItem]
    freight: float = 0
    order_date: str = Field(default_factory=lambda: date.today().isoformat())
    expected_delivery: str = ""
    remarks: str = ""


class TransferIn(BaseModel):
    product_id: str
    from_godown_id: str
    to_godown_id: str
    quantity: float
    remarks: str = ""


class ProductRequestIn(BaseModel):
    product_name: str
    customer_id: Optional[str] = None


class SupplierPaymentIn(BaseModel):
    supplier_id: str
    amount: float
    remarks: str = ""


class CustomerPaymentIn(BaseModel):
    customer_id: str
    amount: float
    remarks: str = ""


class SalaryPaymentIn(BaseModel):
    employee_id: str
    month: str  # YYYY-MM
    amount: float
    remarks: str = ""


# ---------- Godowns ----------
@api.get("/godowns")
async def list_godowns(user=Depends(get_current_user)):
    items = await db.godowns.find({}, {"_id": 0}).to_list(1000)
    # attach current stock
    products = await db.products.find({}, {"_id": 0}).to_list(10000)
    for g in items:
        g["current_stock"] = sum(p.get("stock_by_godown", {}).get(g["id"], 0) for p in products)
    return items


@api.post("/godowns")
async def create_godown(data: GodownIn, user=Depends(get_current_user)):
    g = Godown(**data.model_dump())
    await db.godowns.insert_one(g.model_dump())
    return g


@api.put("/godowns/{gid}")
async def update_godown(gid: str, data: GodownIn, user=Depends(get_current_user)):
    r = await db.godowns.update_one({"id": gid}, {"$set": data.model_dump()})
    if r.matched_count == 0:
        raise HTTPException(404, "Not found")
    return {"ok": True}


@api.delete("/godowns/{gid}")
async def delete_godown(gid: str, user=Depends(get_current_user)):
    await db.godowns.delete_one({"id": gid})
    return {"ok": True}


# ---------- Products ----------
@api.get("/products")
async def list_products(user=Depends(get_current_user)):
    items = await db.products.find({}, {"_id": 0}).to_list(10000)
    for p in items:
        p["total_quantity"] = sum(p.get("stock_by_godown", {}).values())
    return items


@api.post("/products")
async def create_product(data: ProductIn, user=Depends(get_current_user)):
    p = Product(**data.model_dump())
    await db.products.insert_one(p.model_dump())
    return p


@api.put("/products/{pid}")
async def update_product(pid: str, data: ProductIn, user=Depends(get_current_user)):
    r = await db.products.update_one({"id": pid}, {"$set": data.model_dump()})
    if r.matched_count == 0:
        raise HTTPException(404, "Not found")
    return {"ok": True}


@api.delete("/products/{pid}")
async def delete_product(pid: str, user=Depends(get_current_user)):
    await db.products.delete_one({"id": pid})
    return {"ok": True}


# ---------- Customers ----------
@api.get("/customers")
async def list_customers(user=Depends(get_current_user)):
    return await db.customers.find({}, {"_id": 0}).to_list(10000)


@api.post("/customers")
async def create_customer(data: CustomerIn, user=Depends(get_current_user)):
    c = Customer(name=data.name, phone=data.phone, address=data.address, outstanding=data.opening_balance)
    await db.customers.insert_one(c.model_dump())
    return c


@api.put("/customers/{cid}")
async def update_customer(cid: str, data: CustomerIn, user=Depends(get_current_user)):
    updates = {"name": data.name, "phone": data.phone, "address": data.address}
    if data.opening_balance is not None:
        updates["outstanding"] = data.opening_balance
    await db.customers.update_one({"id": cid}, {"$set": updates})
    return {"ok": True}


@api.delete("/customers/{cid}")
async def delete_customer(cid: str, user=Depends(get_current_user)):
    await db.customers.delete_one({"id": cid})
    return {"ok": True}


@api.post("/customers/pay")
async def customer_pay(data: CustomerPaymentIn, user=Depends(get_current_user)):
    c = await db.customers.find_one({"id": data.customer_id})
    if not c:
        raise HTTPException(404, "Customer not found")
    new_out = max(0.0, c.get("outstanding", 0) - data.amount)
    await db.customers.update_one({"id": data.customer_id}, {"$set": {"outstanding": new_out}})
    # reduce oldest credit_sales dues
    remaining = data.amount
    cur = db.sales.find({"customer_id": data.customer_id, "payment_mode": "Credit", "due": {"$gt": 0}}).sort("sale_date", 1)
    async for s in cur:
        if remaining <= 0:
            break
        pay = min(remaining, s.get("due", 0))
        await db.sales.update_one({"id": s["id"]}, {"$set": {"due": s["due"] - pay}})
        remaining -= pay
    await db.customer_payments.insert_one({
        "id": new_id(), "customer_id": data.customer_id, "amount": data.amount,
        "date": now_iso(), "remarks": data.remarks
    })
    return {"ok": True, "outstanding": new_out}


# ---------- Suppliers ----------
@api.get("/suppliers")
async def list_suppliers(user=Depends(get_current_user)):
    return await db.suppliers.find({}, {"_id": 0}).to_list(10000)


@api.post("/suppliers")
async def create_supplier(data: SupplierIn, user=Depends(get_current_user)):
    s = Supplier(name=data.name, phone=data.phone, address=data.address, payable=data.opening_balance)
    await db.suppliers.insert_one(s.model_dump())
    return s


@api.put("/suppliers/{sid}")
async def update_supplier(sid: str, data: SupplierIn, user=Depends(get_current_user)):
    updates = {"name": data.name, "phone": data.phone, "address": data.address}
    if data.opening_balance is not None:
        updates["payable"] = data.opening_balance
    await db.suppliers.update_one({"id": sid}, {"$set": updates})
    return {"ok": True}


@api.delete("/suppliers/{sid}")
async def delete_supplier(sid: str, user=Depends(get_current_user)):
    await db.suppliers.delete_one({"id": sid})
    return {"ok": True}


@api.post("/suppliers/pay")
async def supplier_pay(data: SupplierPaymentIn, user=Depends(get_current_user)):
    s = await db.suppliers.find_one({"id": data.supplier_id})
    if not s:
        raise HTTPException(404, "Supplier not found")
    new_pay = max(0.0, s.get("payable", 0) - data.amount)
    await db.suppliers.update_one({"id": data.supplier_id}, {"$set": {"payable": new_pay}})
    remaining = data.amount
    cur = db.purchases.find({"supplier_id": data.supplier_id, "due": {"$gt": 0}}).sort("purchase_date", 1)
    async for p in cur:
        if remaining <= 0:
            break
        pay = min(remaining, p.get("due", 0))
        await db.purchases.update_one({"id": p["id"]}, {"$set": {"due": p["due"] - pay}})
        remaining -= pay
    await db.supplier_payments.insert_one({
        "id": new_id(), "supplier_id": data.supplier_id, "amount": data.amount,
        "date": now_iso(), "remarks": data.remarks
    })
    return {"ok": True, "payable": new_pay}


# ---------- Purchases ----------
@api.get("/purchases")
async def list_purchases(user=Depends(get_current_user)):
    return await db.purchases.find({}, {"_id": 0}).sort("purchase_date", -1).to_list(10000)


@api.post("/purchases")
async def create_purchase(data: PurchaseIn, user=Depends(get_current_user)):
    sup = await db.suppliers.find_one({"id": data.supplier_id})
    if not sup:
        raise HTTPException(400, "Invalid supplier")
    if not data.items:
        raise HTTPException(400, "At least one item required")
    line_items = []
    subtotal = 0.0
    for it in data.items:
        prod = await db.products.find_one({"id": it.product_id})
        god = await db.godowns.find_one({"id": it.godown_id})
        if not prod or not god:
            raise HTTPException(400, "Invalid product/godown in line item")
        amount = it.quantity * it.price
        subtotal += amount
        line_items.append({
            "product_id": it.product_id, "product_name": prod["name"],
            "godown_id": it.godown_id, "godown_name": god["name"],
            "quantity": it.quantity, "unit": it.unit, "price": it.price, "amount": amount,
        })
    total = subtotal + data.freight
    due = 0 if data.paid else total
    doc = {
        "id": new_id(),
        "supplier_id": data.supplier_id, "supplier_name": sup["name"],
        "items": line_items, "subtotal": subtotal, "freight": data.freight,
        "total": total, "due": due,
        "purchase_date": data.purchase_date,
        "due_date": (datetime.fromisoformat(data.purchase_date) + timedelta(days=15)).date().isoformat(),
        "remarks": data.remarks, "created_at": now_iso(),
    }
    await db.purchases.insert_one(doc)
    # update stock per line
    for it in line_items:
        prod = await db.products.find_one({"id": it["product_id"]})
        stock = prod.get("stock_by_godown", {})
        stock[it["godown_id"]] = stock.get(it["godown_id"], 0) + it["quantity"]
        await db.products.update_one({"id": it["product_id"]}, {"$set": {"stock_by_godown": stock}})
    if due > 0:
        await db.suppliers.update_one({"id": data.supplier_id}, {"$inc": {"payable": due}})
    doc.pop("_id", None)
    return doc


@api.delete("/purchases/{pid}")
async def delete_purchase(pid: str, user=Depends(get_current_user)):
    p = await db.purchases.find_one({"id": pid})
    if not p:
        raise HTTPException(404, "Not found")
    for it in p.get("items", []):
        prod = await db.products.find_one({"id": it["product_id"]})
        if prod:
            stock = prod.get("stock_by_godown", {})
            stock[it["godown_id"]] = max(0, stock.get(it["godown_id"], 0) - it["quantity"])
            await db.products.update_one({"id": prod["id"]}, {"$set": {"stock_by_godown": stock}})
    if p.get("due", 0) > 0:
        await db.suppliers.update_one({"id": p["supplier_id"]}, {"$inc": {"payable": -p["due"]}})
    await db.purchases.delete_one({"id": pid})
    return {"ok": True}


# ---------- Sales ----------
@api.get("/sales")
async def list_sales(user=Depends(get_current_user)):
    return await db.sales.find({}, {"_id": 0}).sort("sale_date", -1).to_list(10000)


@api.post("/sales")
async def create_sale(data: SaleIn, user=Depends(get_current_user)):
    cust = await db.customers.find_one({"id": data.customer_id})
    if not cust:
        raise HTTPException(400, "Invalid customer")
    if not data.items:
        raise HTTPException(400, "At least one item required")
    line_items = []
    subtotal = 0.0
    # validate stock per line
    for it in data.items:
        prod = await db.products.find_one({"id": it.product_id})
        god = await db.godowns.find_one({"id": it.godown_id})
        if not prod or not god:
            raise HTTPException(400, "Invalid product/godown in line item")
        avail = prod.get("stock_by_godown", {}).get(it.godown_id, 0)
        if avail < it.quantity:
            raise HTTPException(400, f"Insufficient stock for {prod['name']} in {god['name']} (available: {avail})")
        amount = it.quantity * it.price
        subtotal += amount
        line_items.append({
            "product_id": it.product_id, "product_name": prod["name"],
            "godown_id": it.godown_id, "godown_name": god["name"],
            "quantity": it.quantity, "unit": it.unit, "price": it.price, "amount": amount,
        })
    total = subtotal + data.freight
    due = total if data.payment_mode == "Credit" else 0
    doc = {
        "id": new_id(),
        "customer_id": data.customer_id, "customer_name": cust["name"],
        "items": line_items, "subtotal": subtotal, "freight": data.freight,
        "total": total, "due": due, "payment_mode": data.payment_mode,
        "sale_date": data.sale_date,
        "due_date": (datetime.fromisoformat(data.sale_date) + timedelta(days=15)).date().isoformat(),
        "remarks": data.remarks, "created_at": now_iso(),
    }
    await db.sales.insert_one(doc)
    for it in line_items:
        prod = await db.products.find_one({"id": it["product_id"]})
        stock = prod.get("stock_by_godown", {})
        stock[it["godown_id"]] = stock.get(it["godown_id"], 0) - it["quantity"]
        await db.products.update_one({"id": it["product_id"]}, {"$set": {"stock_by_godown": stock}})
    if due > 0:
        await db.customers.update_one({"id": data.customer_id}, {"$inc": {"outstanding": due}})
    doc.pop("_id", None)
    return doc


@api.delete("/sales/{sid}")
async def delete_sale(sid: str, user=Depends(get_current_user)):
    s = await db.sales.find_one({"id": sid})
    if not s:
        raise HTTPException(404, "Not found")
    for it in s.get("items", []):
        prod = await db.products.find_one({"id": it["product_id"]})
        if prod:
            stock = prod.get("stock_by_godown", {})
            stock[it["godown_id"]] = stock.get(it["godown_id"], 0) + it["quantity"]
            await db.products.update_one({"id": prod["id"]}, {"$set": {"stock_by_godown": stock}})
    if s.get("due", 0) > 0:
        await db.customers.update_one({"id": s["customer_id"]}, {"$inc": {"outstanding": -s["due"]}})
    await db.sales.delete_one({"id": sid})
    return {"ok": True}


# ---------- Orders (convertible to Sales) ----------
@api.get("/orders")
async def list_orders(user=Depends(get_current_user)):
    return await db.orders.find({}, {"_id": 0}).sort("order_date", -1).to_list(10000)


@api.post("/orders")
async def create_order(data: OrderIn, user=Depends(get_current_user)):
    cust = await db.customers.find_one({"id": data.customer_id})
    if not cust:
        raise HTTPException(400, "Invalid customer")
    if not data.items:
        raise HTTPException(400, "At least one item required")
    line_items = []
    subtotal = 0.0
    for it in data.items:
        prod = await db.products.find_one({"id": it.product_id})
        god = await db.godowns.find_one({"id": it.godown_id})
        if not prod or not god:
            raise HTTPException(400, "Invalid product/godown in line item")
        amount = it.quantity * it.price
        subtotal += amount
        line_items.append({
            "product_id": it.product_id, "product_name": prod["name"],
            "godown_id": it.godown_id, "godown_name": god["name"],
            "quantity": it.quantity, "unit": it.unit, "price": it.price, "amount": amount,
        })
    total = subtotal + data.freight
    doc = {
        "id": new_id(), "customer_id": data.customer_id, "customer_name": cust["name"],
        "items": line_items, "subtotal": subtotal, "freight": data.freight, "total": total,
        "order_date": data.order_date, "expected_delivery": data.expected_delivery,
        "status": "Pending", "remarks": data.remarks, "created_at": now_iso(),
    }
    await db.orders.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.delete("/orders/{oid}")
async def delete_order(oid: str, user=Depends(get_current_user)):
    await db.orders.delete_one({"id": oid})
    return {"ok": True}


class OrderConvertIn(BaseModel):
    payment_mode: Literal["Cash", "Credit", "Online"] = "Credit"


@api.post("/orders/{oid}/convert")
async def convert_order(oid: str, data: OrderConvertIn, user=Depends(get_current_user)):
    o = await db.orders.find_one({"id": oid})
    if not o:
        raise HTTPException(404, "Order not found")
    if o.get("status") == "Converted":
        raise HTTPException(400, "Order already converted")
    # build SaleIn payload
    sale_items = [
        LineItem(product_id=it["product_id"], quantity=it["quantity"], unit=it["unit"],
                 price=it["price"], godown_id=it["godown_id"])
        for it in o["items"]
    ]
    sale = SaleIn(
        customer_id=o["customer_id"], items=sale_items, freight=o.get("freight", 0),
        payment_mode=data.payment_mode, sale_date=date.today().isoformat(),
        remarks=f"Converted from Order · {o.get('remarks', '')}",
    )
    created = await create_sale(sale, user)
    await db.orders.update_one({"id": oid}, {"$set": {"status": "Converted", "sale_id": created["id"]}})
    return {"ok": True, "sale": created}


# ---------- Stock Transfer ----------
@api.get("/transfers")
async def list_transfers(user=Depends(get_current_user)):
    return await db.transfers.find({}, {"_id": 0}).sort("date", -1).to_list(10000)


@api.post("/transfers")
async def create_transfer(data: TransferIn, user=Depends(get_current_user)):
    prod = await db.products.find_one({"id": data.product_id})
    if not prod:
        raise HTTPException(404, "Product not found")
    stock = prod.get("stock_by_godown", {})
    if stock.get(data.from_godown_id, 0) < data.quantity:
        raise HTTPException(400, "Insufficient stock in source godown")
    stock[data.from_godown_id] -= data.quantity
    stock[data.to_godown_id] = stock.get(data.to_godown_id, 0) + data.quantity
    await db.products.update_one({"id": prod["id"]}, {"$set": {"stock_by_godown": stock}})
    from_g = await db.godowns.find_one({"id": data.from_godown_id})
    to_g = await db.godowns.find_one({"id": data.to_godown_id})
    doc = {
        "id": new_id(),
        "product_id": data.product_id,
        "product_name": prod["name"],
        "from_godown_id": data.from_godown_id,
        "from_godown_name": from_g["name"] if from_g else "",
        "to_godown_id": data.to_godown_id,
        "to_godown_name": to_g["name"] if to_g else "",
        "quantity": data.quantity,
        "date": now_iso(),
        "remarks": data.remarks,
    }
    await db.transfers.insert_one(doc)
    doc.pop("_id", None)
    return doc


# ---------- Employees & Attendance ----------
@api.get("/employees")
async def list_employees(user=Depends(get_current_user)):
    return await db.employees.find({}, {"_id": 0}).to_list(1000)


@api.post("/employees")
async def create_employee(data: EmployeeIn, user=Depends(get_current_user)):
    e = Employee(**data.model_dump())
    await db.employees.insert_one(e.model_dump())
    return e


@api.put("/employees/{eid}")
async def update_employee(eid: str, data: EmployeeIn, user=Depends(get_current_user)):
    await db.employees.update_one({"id": eid}, {"$set": data.model_dump()})
    return {"ok": True}


@api.delete("/employees/{eid}")
async def delete_employee(eid: str, user=Depends(get_current_user)):
    await db.employees.delete_one({"id": eid})
    return {"ok": True}


@api.get("/attendance")
async def get_attendance(month: str = Query(...), user=Depends(get_current_user)):
    # month in YYYY-MM
    items = await db.attendance.find({"date": {"$regex": f"^{month}"}}, {"_id": 0}).to_list(10000)
    return items


@api.post("/attendance")
async def mark_attendance(data: AttendanceIn, user=Depends(get_current_user)):
    await db.attendance.update_one(
        {"employee_id": data.employee_id, "date": data.date},
        {"$set": {"employee_id": data.employee_id, "date": data.date, "status": data.status, "id": new_id()}},
        upsert=True,
    )
    return {"ok": True}


@api.get("/salary/summary")
async def salary_summary(month: str = Query(...), user=Depends(get_current_user)):
    emps = await db.employees.find({}, {"_id": 0}).to_list(1000)
    attendance = await db.attendance.find({"date": {"$regex": f"^{month}"}}, {"_id": 0}).to_list(10000)
    # count days in month
    y, m = map(int, month.split("-"))
    if m == 12:
        next_m = datetime(y + 1, 1, 1)
    else:
        next_m = datetime(y, m + 1, 1)
    days = (next_m - datetime(y, m, 1)).days
    result = []
    payments = await db.salary_payments.find({"month": month}, {"_id": 0}).to_list(10000)
    for e in emps:
        att = [a for a in attendance if a["employee_id"] == e["id"]]
        present = sum(1 for a in att if a["status"] == "Present")
        half = sum(1 for a in att if a["status"] == "Half Day")
        absent = sum(1 for a in att if a["status"] == "Absent")
        per_day = e["monthly_salary"] / days if days else 0
        payable = per_day * (present + 0.5 * half)
        paid = sum(p["amount"] for p in payments if p["employee_id"] == e["id"])
        result.append({
            "employee_id": e["id"], "name": e["name"], "monthly_salary": e["monthly_salary"],
            "present": present, "half_day": half, "absent": absent, "days_in_month": days,
            "payable": round(payable, 2), "paid": paid, "balance": round(payable - paid, 2),
        })
    return result


@api.post("/salary/pay")
async def pay_salary(data: SalaryPaymentIn, user=Depends(get_current_user)):
    await db.salary_payments.insert_one({
        "id": new_id(), "employee_id": data.employee_id, "month": data.month,
        "amount": data.amount, "date": now_iso(), "remarks": data.remarks,
    })
    return {"ok": True}


# ---------- Product Requests ----------
@api.get("/product-requests")
async def list_requests(user=Depends(get_current_user)):
    pipeline = [
        {"$group": {"_id": {"$toLower": "$product_name"}, "count": {"$sum": 1}, "product_name": {"$first": "$product_name"}, "last": {"$max": "$date"}}},
        {"$sort": {"count": -1}},
    ]
    items = []
    async for doc in db.product_requests.aggregate(pipeline):
        items.append({"product_name": doc["product_name"], "count": doc["count"], "last": doc["last"]})
    return items


@api.post("/product-requests")
async def add_request(data: ProductRequestIn, user=Depends(get_current_user)):
    await db.product_requests.insert_one({
        "id": new_id(), "product_name": data.product_name.strip(),
        "customer_id": data.customer_id, "date": now_iso(),
    })
    return {"ok": True}


# ---------- Dashboard ----------
@api.get("/dashboard/stats")
async def dashboard_stats(user=Depends(get_current_user)):
    products = await db.products.find({}, {"_id": 0}).to_list(10000)
    godowns = await db.godowns.find({}, {"_id": 0}).to_list(1000)
    customers = await db.customers.find({}, {"_id": 0}).to_list(10000)
    suppliers = await db.suppliers.find({}, {"_id": 0}).to_list(10000)
    today = date.today().isoformat()
    month = today[:7]
    sales_today = await db.sales.find({"sale_date": today}, {"_id": 0}).to_list(10000)
    sales_month = await db.sales.find({"sale_date": {"$regex": f"^{month}"}}, {"_id": 0}).to_list(10000)
    total_inventory = sum(sum(p.get("stock_by_godown", {}).values()) for p in products)
    total_stock_value = sum(sum(p.get("stock_by_godown", {}).values()) * p.get("retail_price", 0) for p in products)
    low_stock = [p for p in products if 0 < sum(p.get("stock_by_godown", {}).values()) <= p.get("min_stock", 0)]
    out_stock = [p for p in products if sum(p.get("stock_by_godown", {}).values()) == 0]
    pending_cust = sum(c.get("outstanding", 0) for c in customers)
    pending_sup = sum(s.get("payable", 0) for s in suppliers)
    # employees today
    att_today = await db.attendance.find({"date": today, "status": {"$in": ["Present", "Half Day"]}}, {"_id": 0}).to_list(1000)
    # alerts count
    overdue_cust = 0
    async for s in db.sales.find({"payment_mode": "Credit", "due": {"$gt": 0}}, {"_id": 0}):
        if (datetime.fromisoformat(s["sale_date"]).date() + timedelta(days=15)) < date.today():
            overdue_cust += 1
    freq_req = await db.product_requests.aggregate([
        {"$group": {"_id": {"$toLower": "$product_name"}, "count": {"$sum": 1}}},
        {"$match": {"count": {"$gte": 5}}},
    ]).to_list(1000)
    alerts_count = len(low_stock) + len(out_stock) + overdue_cust + len(freq_req)

    return {
        "total_inventory": total_inventory,
        "total_products": len(products),
        "total_godowns": len(godowns),
        "total_stock_value": total_stock_value,
        "sales_today": sum(s["total"] for s in sales_today),
        "sales_month": sum(s["total"] for s in sales_month),
        "pending_customer_payments": pending_cust,
        "pending_supplier_payments": pending_sup,
        "low_stock_count": len(low_stock),
        "out_of_stock_count": len(out_stock),
        "employees_present": len(att_today),
        "alerts_count": alerts_count,
    }


@api.get("/dashboard/charts")
async def dashboard_charts(user=Depends(get_current_user)):
    # Monthly sales trend last 6 months
    today = date.today()
    months = []
    for i in range(5, -1, -1):
        y = today.year
        m = today.month - i
        while m <= 0:
            m += 12
            y -= 1
        months.append(f"{y:04d}-{m:02d}")
    sales_trend = []
    for mo in months:
        sales = await db.sales.find({"sale_date": {"$regex": f"^{mo}"}}, {"_id": 0}).to_list(10000)
        sales_trend.append({"month": mo, "total": sum(s["total"] for s in sales)})

    # Inventory distribution by godown
    products = await db.products.find({}, {"_id": 0}).to_list(10000)
    godowns = await db.godowns.find({}, {"_id": 0}).to_list(1000)
    inv_by_godown = []
    for g in godowns:
        qty = sum(p.get("stock_by_godown", {}).get(g["id"], 0) for p in products)
        inv_by_godown.append({"godown": g["name"], "quantity": qty})

    # Fast/slow moving: total qty sold per product last 30 days
    thirty = (today - timedelta(days=30)).isoformat()
    sales_recent = await db.sales.find({"sale_date": {"$gte": thirty}}, {"_id": 0}).to_list(20000)
    by_prod = {}
    for s in sales_recent:
        for it in s.get("items", []):
            by_prod[it["product_name"]] = by_prod.get(it["product_name"], 0) + it["quantity"]
    sorted_p = sorted(by_prod.items(), key=lambda x: x[1], reverse=True)
    fast_moving = [{"product": k, "qty": v} for k, v in sorted_p[:5]]
    slow_moving = [{"product": k, "qty": v} for k, v in sorted_p[-5:]] if len(sorted_p) > 5 else []

    # Category distribution
    cat = {}
    for p in products:
        c = p.get("category", "General")
        cat[c] = cat.get(c, 0) + sum(p.get("stock_by_godown", {}).values())
    category_dist = [{"category": k, "value": v} for k, v in cat.items()]

    return {
        "sales_trend": sales_trend,
        "inventory_by_godown": inv_by_godown,
        "fast_moving": fast_moving,
        "slow_moving": slow_moving,
        "category_distribution": category_dist,
    }


# ---------- Alerts ----------
@api.get("/alerts")
async def alerts(user=Depends(get_current_user)):
    products = await db.products.find({}, {"_id": 0}).to_list(10000)
    low_stock = []
    out_stock = []
    for p in products:
        total = sum(p.get("stock_by_godown", {}).values())
        if total == 0:
            out_stock.append({"id": p["id"], "name": p["name"], "min_stock": p.get("min_stock", 0), "total": 0})
        elif total <= p.get("min_stock", 0):
            low_stock.append({"id": p["id"], "name": p["name"], "min_stock": p.get("min_stock", 0), "total": total})

    overdue_customers = []
    today = date.today()
    async for s in db.sales.find({"payment_mode": "Credit", "due": {"$gt": 0}}, {"_id": 0}):
        due_date = datetime.fromisoformat(s["sale_date"]).date() + timedelta(days=15)
        if due_date < today:
            overdue_customers.append({
                "sale_id": s["id"], "customer_name": s["customer_name"], "amount": s["due"],
                "sale_date": s["sale_date"], "overdue_days": (today - due_date).days,
            })

    overdue_suppliers = []
    async for p in db.purchases.find({"due": {"$gt": 0}}, {"_id": 0}):
        due_date = datetime.fromisoformat(p["purchase_date"]).date() + timedelta(days=15)
        if due_date < today:
            overdue_suppliers.append({
                "purchase_id": p["id"], "supplier_name": p["supplier_name"], "amount": p["due"],
                "purchase_date": p["purchase_date"], "overdue_days": (today - due_date).days,
            })

    freq_req = []
    async for r in db.product_requests.aggregate([
        {"$group": {"_id": {"$toLower": "$product_name"}, "count": {"$sum": 1}, "product_name": {"$first": "$product_name"}}},
        {"$match": {"count": {"$gte": 5}}},
        {"$sort": {"count": -1}},
    ]):
        freq_req.append({"product_name": r["product_name"], "count": r["count"]})

    return {
        "low_stock": low_stock,
        "out_of_stock": out_stock,
        "overdue_customers": overdue_customers,
        "overdue_suppliers": overdue_suppliers,
        "frequent_requests": freq_req,
    }


# ---------- Global Search ----------
@api.get("/search")
async def search(q: str = Query(..., min_length=1), user=Depends(get_current_user)):
    q_lower = q.lower()
    results = {"products": [], "customers": [], "suppliers": [], "employees": [], "godowns": [], "purchases": [], "sales": []}

    async def collect(col, key, fields):
        items = await db[col].find({}, {"_id": 0}).to_list(2000)
        for it in items:
            if any(q_lower in str(it.get(f, "")).lower() for f in fields):
                results[key].append(it)
                if len(results[key]) >= 10:
                    break

    await collect("products", "products", ["name", "category"])
    await collect("customers", "customers", ["name", "phone"])
    await collect("suppliers", "suppliers", ["name", "phone"])
    await collect("employees", "employees", ["name", "phone"])
    await collect("godowns", "godowns", ["name", "location"])
    await collect("purchases", "purchases", ["supplier_name"])
    await collect("sales", "sales", ["customer_name"])
    return results


# ---------- Business Config ----------
@api.get("/config")
async def get_config(user=Depends(get_current_user)):
    row = await db.settings.find_one({"key": "business_name"})
    name = row["value"] if row else os.environ.get("BUSINESS_NAME", "SSS")
    return {"business_name": name}


# ---------- Startup: seed owner + demo data ----------
async def seed_owner():
    email = os.environ["OWNER_EMAIL"].lower()
    pw = os.environ["OWNER_PASSWORD"]
    existing = await db.users.find_one({"email": email})
    if not existing:
        await db.users.insert_one({
            "id": new_id(), "email": email, "password_hash": hash_password(pw),
            "name": "Owner", "role": "owner", "created_at": now_iso(),
        })
        logger.info("Seeded owner user")
    elif not verify_password(pw, existing["password_hash"]):
        await db.users.update_one({"email": email}, {"$set": {"password_hash": hash_password(pw)}})
        logger.info("Updated owner password")


async def seed_demo():
    if await db.godowns.count_documents({}) > 0:
        return
    logger.info("Seeding demo data...")
    g1 = {"id": new_id(), "name": "Main Warehouse", "location": "Delhi", "capacity": 5000, "created_at": now_iso()}
    g2 = {"id": new_id(), "name": "North Branch", "location": "Chandigarh", "capacity": 2000, "created_at": now_iso()}
    g3 = {"id": new_id(), "name": "South Depot", "location": "Bangalore", "capacity": 3000, "created_at": now_iso()}
    await db.godowns.insert_many([g1, g2, g3])

    products = [
        {"id": new_id(), "name": "Basmati Rice 25kg", "category": "Grains", "unit": "bag",
         "min_stock": 20, "wholesale_price": 1200, "semi_wholesale_price": 1300, "retail_price": 1450,
         "stock_by_godown": {g1["id"]: 45, g2["id"]: 15, g3["id"]: 30}, "created_at": now_iso()},
        {"id": new_id(), "name": "Refined Sunflower Oil 15L", "category": "Oils", "unit": "tin",
         "min_stock": 15, "wholesale_price": 1800, "semi_wholesale_price": 1900, "retail_price": 2050,
         "stock_by_godown": {g1["id"]: 12, g2["id"]: 8, g3["id"]: 20}, "created_at": now_iso()},
        {"id": new_id(), "name": "Toor Dal 50kg", "category": "Pulses", "unit": "bag",
         "min_stock": 10, "wholesale_price": 6500, "semi_wholesale_price": 6800, "retail_price": 7200,
         "stock_by_godown": {g1["id"]: 25, g2["id"]: 5, g3["id"]: 0}, "created_at": now_iso()},
        {"id": new_id(), "name": "Sugar 50kg", "category": "Grocery", "unit": "bag",
         "min_stock": 30, "wholesale_price": 2100, "semi_wholesale_price": 2200, "retail_price": 2350,
         "stock_by_godown": {g1["id"]: 60, g2["id"]: 20, g3["id"]: 40}, "created_at": now_iso()},
        {"id": new_id(), "name": "Wheat Atta 10kg", "category": "Grains", "unit": "bag",
         "min_stock": 25, "wholesale_price": 380, "semi_wholesale_price": 410, "retail_price": 450,
         "stock_by_godown": {g1["id"]: 100, g2["id"]: 40, g3["id"]: 60}, "created_at": now_iso()},
        {"id": new_id(), "name": "Tata Salt 1kg (Case)", "category": "Grocery", "unit": "case",
         "min_stock": 10, "wholesale_price": 480, "semi_wholesale_price": 510, "retail_price": 550,
         "stock_by_godown": {g1["id"]: 8, g2["id"]: 0, g3["id"]: 5}, "created_at": now_iso()},
    ]
    await db.products.insert_many(products)

    customers = [
        {"id": new_id(), "name": "Sharma Kirana Store", "phone": "9876543210", "address": "Rohini, Delhi", "outstanding": 0, "created_at": now_iso()},
        {"id": new_id(), "name": "Gupta Retailers", "phone": "9876500001", "address": "Karol Bagh, Delhi", "outstanding": 0, "created_at": now_iso()},
        {"id": new_id(), "name": "Verma General Store", "phone": "9998887770", "address": "Chandigarh Sector 22", "outstanding": 0, "created_at": now_iso()},
        {"id": new_id(), "name": "Iyer Provisions", "phone": "9812345678", "address": "Bangalore Jayanagar", "outstanding": 0, "created_at": now_iso()},
    ]
    await db.customers.insert_many(customers)

    suppliers = [
        {"id": new_id(), "name": "Punjab Grains Co.", "phone": "9911002200", "address": "Ludhiana", "payable": 0, "created_at": now_iso()},
        {"id": new_id(), "name": "Golden Oils Ltd.", "phone": "9822001100", "address": "Mumbai", "payable": 0, "created_at": now_iso()},
        {"id": new_id(), "name": "Rajasthan Sugar Mills", "phone": "9833445566", "address": "Jaipur", "payable": 0, "created_at": now_iso()},
    ]
    await db.suppliers.insert_many(suppliers)

    employees = [
        {"id": new_id(), "name": "Ravi Kumar", "phone": "9000000001", "joining_date": "2024-01-15", "monthly_salary": 22000, "created_at": now_iso()},
        {"id": new_id(), "name": "Sunita Devi", "phone": "9000000002", "joining_date": "2023-06-01", "monthly_salary": 18000, "created_at": now_iso()},
        {"id": new_id(), "name": "Amit Singh", "phone": "9000000003", "joining_date": "2024-09-10", "monthly_salary": 25000, "created_at": now_iso()},
    ]
    await db.employees.insert_many(employees)

    # Some sales and purchases across dates
    today = date.today()
    sample_sales = [
        (customers[0], products[0], 5, 1450, "Cash", 0),
        (customers[1], products[4], 20, 450, "Credit", 20),
        (customers[2], products[3], 3, 2350, "Online", 2),
        (customers[3], products[1], 4, 2050, "Credit", 25),
        (customers[0], products[2], 2, 7200, "Cash", 5),
    ]
    for i, (cust, prod, qty, price, mode, days_ago) in enumerate(sample_sales):
        d = (today - timedelta(days=days_ago)).isoformat()
        total = qty * price
        due = total if mode == "Credit" else 0
        god = g1
        doc = {
            "id": new_id(), "customer_id": cust["id"], "customer_name": cust["name"],
            "product_id": prod["id"], "product_name": prod["name"], "godown_id": god["id"], "godown_name": god["name"],
            "quantity": qty, "unit": prod["unit"], "selling_price": price, "freight": 0,
            "total": total, "due": due, "payment_mode": mode, "sale_date": d,
            "due_date": (datetime.fromisoformat(d) + timedelta(days=15)).date().isoformat(),
            "remarks": "", "created_at": now_iso(),
        }
        await db.sales.insert_one(doc)
        if due > 0:
            await db.customers.update_one({"id": cust["id"]}, {"$inc": {"outstanding": due}})
        stock = prod["stock_by_godown"]
        stock[god["id"]] = max(0, stock.get(god["id"], 0) - qty)
        await db.products.update_one({"id": prod["id"]}, {"$set": {"stock_by_godown": stock}})

    sample_purchases = [
        (suppliers[0], products[0], 50, 1200, g1, 3, False),
        (suppliers[1], products[1], 30, 1800, g1, 20, False),
        (suppliers[2], products[3], 40, 2100, g2, 8, True),
    ]
    for sup, prod, qty, price, god, days_ago, paid in sample_purchases:
        d = (today - timedelta(days=days_ago)).isoformat()
        total = qty * price
        due = 0 if paid else total
        doc = {
            "id": new_id(), "supplier_id": sup["id"], "supplier_name": sup["name"],
            "product_id": prod["id"], "product_name": prod["name"], "godown_id": god["id"], "godown_name": god["name"],
            "quantity": qty, "unit": prod["unit"], "purchase_price": price, "freight": 0,
            "total": total, "due": due, "purchase_date": d,
            "due_date": (datetime.fromisoformat(d) + timedelta(days=15)).date().isoformat(),
            "remarks": "", "created_at": now_iso(),
        }
        await db.purchases.insert_one(doc)
        if due > 0:
            await db.suppliers.update_one({"id": sup["id"]}, {"$inc": {"payable": due}})

    # a few product requests
    for name in ["Amul Butter 500g", "Amul Butter 500g", "Maggi Noodles", "Amul Butter 500g", "Maggi Noodles", "Amul Butter 500g", "Amul Butter 500g"]:
        await db.product_requests.insert_one({
            "id": new_id(), "product_name": name, "customer_id": None, "date": now_iso(),
        })
    logger.info("Demo data seeded")


@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await seed_owner()
    # Demo data seeding is disabled — start with a clean database.


@app.on_event("shutdown")
async def shutdown():
    client.close()


@api.get("/")
async def root():
    return {"message": "SSS Trading API"}


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
