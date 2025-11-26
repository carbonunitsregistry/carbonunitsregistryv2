from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, field_validator
from typing import List, Optional
import uuid
from datetime import datetime, timezone
import random
import string

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# ============ MODELS ============

class Company(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    bin: str  # Business Identification Number - exactly 12 digits
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    @field_validator('bin')
    @classmethod
    def validate_bin(cls, v):
        if not v.isdigit() or len(v) != 12:
            raise ValueError('BIN must consist of exactly 12 digits')
        return v

class CompanyCreate(BaseModel):
    name: str
    bin: str

    @field_validator('bin')
    @classmethod
    def validate_bin(cls, v):
        if not v.isdigit() or len(v) != 12:
            raise ValueError('BIN must consist of exactly 12 digits')
        return v

class Account(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    company_id: str
    account_type: str  # 'carbon' or 'offset'
    account_number: str = Field(default_factory=lambda: ''.join(random.choices(string.digits, k=16)))
    custom_name: Optional[str] = None
    balance: int = 0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class AccountCreate(BaseModel):
    company_id: str
    account_type: str  # 'carbon' or 'offset'
    custom_name: Optional[str] = None

    @field_validator('account_type')
    @classmethod
    def validate_account_type(cls, v):
        if v not in ['carbon', 'offset']:
            raise ValueError('Account type must be either "carbon" or "offset"')
        return v

class Unit(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    account_id: str
    unique_identifier: str  # Format: TYPE-YYYY-YYYY-XXXXXX (type-issued-expiry-random)
    unit_type: str  # 'quota' or 'offset'
    year_issued: int
    year_expiration: Optional[int] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UnitCreate(BaseModel):
    account_id: str
    unit_type: str  # 'quota' or 'offset'
    year_issued: int
    year_expiration: Optional[int] = None
    quantity: int = 1

    @field_validator('unit_type')
    @classmethod
    def validate_unit_type(cls, v):
        if v not in ['quota', 'offset']:
            raise ValueError('Unit type must be either "quota" or "offset"')
        return v

class Transaction(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    from_account_id: str
    to_account_id: str
    from_company_id: str
    to_company_id: str
    from_company_name: str
    to_company_name: str
    quantity: int
    transaction_type: str  # 'internal' or 'external'
    unit_type: str  # 'carbon' or 'offset'
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class TransferCreate(BaseModel):
    from_account_id: str
    to_account_id: str
    quantity: int

class ExternalTransferCreate(BaseModel):
    from_account_id: str
    recipient_bin: str
    to_account_id: str
    quantity: int

# ============ COMPANY ENDPOINTS ============

@api_router.get("/")
async def root():
    return {"message": "Carbon Units Registry API"}

@api_router.post("/companies", response_model=Company)
async def create_company(input: CompanyCreate):
    # Check if BIN already exists
    existing = await db.companies.find_one({"bin": input.bin})
    if existing:
        raise HTTPException(status_code=400, detail="Company with this BIN already exists")
    
    company = Company(**input.model_dump())
    doc = company.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.companies.insert_one(doc)
    return company

@api_router.get("/companies", response_model=List[Company])
async def get_companies():
    companies = await db.companies.find({}, {"_id": 0}).to_list(1000)
    for c in companies:
        if isinstance(c['created_at'], str):
            c['created_at'] = datetime.fromisoformat(c['created_at'])
    return companies

@api_router.get("/companies/{company_id}", response_model=Company)
async def get_company(company_id: str):
    company = await db.companies.find_one({"id": company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    if isinstance(company['created_at'], str):
        company['created_at'] = datetime.fromisoformat(company['created_at'])
    return company

@api_router.get("/companies/bin/{bin}")
async def get_company_by_bin(bin: str):
    company = await db.companies.find_one({"bin": bin}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    if isinstance(company['created_at'], str):
        company['created_at'] = datetime.fromisoformat(company['created_at'])
    return company

@api_router.delete("/companies/{company_id}")
async def delete_company(company_id: str):
    result = await db.companies.delete_one({"id": company_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Company not found")
    # Also delete related accounts and transactions
    await db.accounts.delete_many({"company_id": company_id})
    return {"message": "Company deleted successfully"}

# ============ ACCOUNT ENDPOINTS ============

@api_router.post("/accounts", response_model=Account)
async def create_account(input: AccountCreate):
    # Verify company exists
    company = await db.companies.find_one({"id": input.company_id})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    account = Account(**input.model_dump())
    doc = account.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.accounts.insert_one(doc)
    return account

@api_router.get("/accounts", response_model=List[Account])
async def get_accounts(company_id: Optional[str] = None):
    query = {"company_id": company_id} if company_id else {}
    accounts = await db.accounts.find(query, {"_id": 0}).to_list(1000)
    for a in accounts:
        if isinstance(a['created_at'], str):
            a['created_at'] = datetime.fromisoformat(a['created_at'])
    return accounts

@api_router.get("/accounts/{account_id}", response_model=Account)
async def get_account(account_id: str):
    account = await db.accounts.find_one({"id": account_id}, {"_id": 0})
    if not account:
        raise HTTPException(status_code=404, detail="Account not found")
    if isinstance(account['created_at'], str):
        account['created_at'] = datetime.fromisoformat(account['created_at'])
    return account

@api_router.put("/accounts/{account_id}")
async def update_account(account_id: str, custom_name: str):
    result = await db.accounts.update_one(
        {"id": account_id},
        {"$set": {"custom_name": custom_name}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Account not found")
    return {"message": "Account updated successfully"}

@api_router.delete("/accounts/{account_id}")
async def delete_account(account_id: str):
    result = await db.accounts.delete_one({"id": account_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Account not found")
    return {"message": "Account deleted successfully"}

# ============ UNIT ENDPOINTS ============

def generate_unique_identifier(unit_type: str, year_issued: int, year_expiration: Optional[int]) -> str:
    type_code = "QTA" if unit_type == "quota" else "OFS"
    expiry_code = str(year_expiration) if year_expiration else "NONE"
    random_part = ''.join(random.choices(string.ascii_uppercase + string.digits, k=8))
    return f"{type_code}-{year_issued}-{expiry_code}-{random_part}"

@api_router.post("/units", response_model=List[Unit])
async def issue_units(input: UnitCreate):
    # Verify account exists
    account = await db.accounts.find_one({"id": input.account_id})
    if not account:
        raise HTTPException(status_code=404, detail="Account not found")
    
    # Validate account type matches unit type
    if input.unit_type == 'quota' and account['account_type'] != 'carbon':
        raise HTTPException(status_code=400, detail="Quota units can only be issued to carbon accounts")
    if input.unit_type == 'offset' and account['account_type'] != 'offset':
        raise HTTPException(status_code=400, detail="Offset units can only be issued to offset accounts")
    
    units = []
    for _ in range(input.quantity):
        unit = Unit(
            account_id=input.account_id,
            unique_identifier=generate_unique_identifier(input.unit_type, input.year_issued, input.year_expiration),
            unit_type=input.unit_type,
            year_issued=input.year_issued,
            year_expiration=input.year_expiration
        )
        doc = unit.model_dump()
        doc['created_at'] = doc['created_at'].isoformat()
        await db.units.insert_one(doc)
        units.append(unit)
    
    # Update account balance
    await db.accounts.update_one(
        {"id": input.account_id},
        {"$inc": {"balance": input.quantity}}
    )
    
    return units

@api_router.get("/units", response_model=List[Unit])
async def get_units(account_id: Optional[str] = None):
    query = {"account_id": account_id} if account_id else {}
    units = await db.units.find(query, {"_id": 0}).to_list(10000)
    for u in units:
        if isinstance(u['created_at'], str):
            u['created_at'] = datetime.fromisoformat(u['created_at'])
    return units

# ============ TRANSFER ENDPOINTS ============

@api_router.post("/transfers/internal", response_model=Transaction)
async def internal_transfer(input: TransferCreate):
    # Get both accounts
    from_account = await db.accounts.find_one({"id": input.from_account_id}, {"_id": 0})
    to_account = await db.accounts.find_one({"id": input.to_account_id}, {"_id": 0})
    
    if not from_account:
        raise HTTPException(status_code=404, detail="Source account not found")
    if not to_account:
        raise HTTPException(status_code=404, detail="Destination account not found")
    
    # Verify same company
    if from_account['company_id'] != to_account['company_id']:
        raise HTTPException(status_code=400, detail="Internal transfers must be within the same company")
    
    # Verify same account type
    if from_account['account_type'] != to_account['account_type']:
        raise HTTPException(status_code=400, detail="Cannot transfer between different account types")
    
    # Verify sufficient balance
    if from_account['balance'] < input.quantity:
        raise HTTPException(status_code=400, detail="Insufficient balance")
    
    # Get company info
    company = await db.companies.find_one({"id": from_account['company_id']}, {"_id": 0})
    
    # Create transaction
    transaction = Transaction(
        from_account_id=input.from_account_id,
        to_account_id=input.to_account_id,
        from_company_id=company['id'],
        to_company_id=company['id'],
        from_company_name=company['name'],
        to_company_name=company['name'],
        quantity=input.quantity,
        transaction_type='internal',
        unit_type=from_account['account_type']
    )
    
    # Update balances
    await db.accounts.update_one({"id": input.from_account_id}, {"$inc": {"balance": -input.quantity}})
    await db.accounts.update_one({"id": input.to_account_id}, {"$inc": {"balance": input.quantity}})
    
    # Transfer actual units
    units_to_transfer = await db.units.find({"account_id": input.from_account_id}).to_list(input.quantity)
    for unit in units_to_transfer[:input.quantity]:
        await db.units.update_one({"id": unit['id']}, {"$set": {"account_id": input.to_account_id}})
    
    # Save transaction
    doc = transaction.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.transactions.insert_one(doc)
    
    return transaction

@api_router.post("/transfers/external", response_model=Transaction)
async def external_transfer(input: ExternalTransferCreate):
    # Get source account
    from_account = await db.accounts.find_one({"id": input.from_account_id}, {"_id": 0})
    if not from_account:
        raise HTTPException(status_code=404, detail="Source account not found")
    
    # Get recipient company by BIN
    to_company = await db.companies.find_one({"bin": input.recipient_bin}, {"_id": 0})
    if not to_company:
        raise HTTPException(status_code=404, detail="Recipient company not found")
    
    # Get destination account
    to_account = await db.accounts.find_one({"id": input.to_account_id}, {"_id": 0})
    if not to_account:
        raise HTTPException(status_code=404, detail="Destination account not found")
    
    # Verify destination account belongs to recipient company
    if to_account['company_id'] != to_company['id']:
        raise HTTPException(status_code=400, detail="Destination account does not belong to the recipient company")
    
    # Verify same account type
    if from_account['account_type'] != to_account['account_type']:
        raise HTTPException(status_code=400, detail="Cannot transfer between different account types")
    
    # Verify sufficient balance
    if from_account['balance'] < input.quantity:
        raise HTTPException(status_code=400, detail="Insufficient balance")
    
    # Get source company
    from_company = await db.companies.find_one({"id": from_account['company_id']}, {"_id": 0})
    
    # Create transaction
    transaction = Transaction(
        from_account_id=input.from_account_id,
        to_account_id=input.to_account_id,
        from_company_id=from_company['id'],
        to_company_id=to_company['id'],
        from_company_name=from_company['name'],
        to_company_name=to_company['name'],
        quantity=input.quantity,
        transaction_type='external',
        unit_type=from_account['account_type']
    )
    
    # Update balances
    await db.accounts.update_one({"id": input.from_account_id}, {"$inc": {"balance": -input.quantity}})
    await db.accounts.update_one({"id": input.to_account_id}, {"$inc": {"balance": input.quantity}})
    
    # Transfer actual units
    units_to_transfer = await db.units.find({"account_id": input.from_account_id}).to_list(input.quantity)
    for unit in units_to_transfer[:input.quantity]:
        await db.units.update_one({"id": unit['id']}, {"$set": {"account_id": input.to_account_id}})
    
    # Save transaction
    doc = transaction.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.transactions.insert_one(doc)
    
    return transaction

# ============ TRANSACTION ENDPOINTS ============

@api_router.get("/transactions", response_model=List[Transaction])
async def get_transactions():
    transactions = await db.transactions.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    for t in transactions:
        if isinstance(t['created_at'], str):
            t['created_at'] = datetime.fromisoformat(t['created_at'])
    return transactions

# ============ STATISTICS ENDPOINTS ============

@api_router.get("/stats")
async def get_stats():
    companies_count = await db.companies.count_documents({})
    accounts_count = await db.accounts.count_documents({})
    transactions_count = await db.transactions.count_documents({})
    
    # Get total units by type
    carbon_accounts = await db.accounts.find({"account_type": "carbon"}, {"_id": 0, "balance": 1}).to_list(1000)
    offset_accounts = await db.accounts.find({"account_type": "offset"}, {"_id": 0, "balance": 1}).to_list(1000)
    
    total_carbon = sum(a['balance'] for a in carbon_accounts)
    total_offset = sum(a['balance'] for a in offset_accounts)
    
    return {
        "companies_count": companies_count,
        "accounts_count": accounts_count,
        "transactions_count": transactions_count,
        "total_carbon_units": total_carbon,
        "total_offset_units": total_offset
    }

@api_router.get("/companies/{company_id}/balances")
async def get_company_balances(company_id: str):
    accounts = await db.accounts.find({"company_id": company_id}, {"_id": 0}).to_list(100)
    carbon_balance = sum(a['balance'] for a in accounts if a['account_type'] == 'carbon')
    offset_balance = sum(a['balance'] for a in accounts if a['account_type'] == 'offset')
    return {
        "carbon_balance": carbon_balance,
        "offset_balance": offset_balance,
        "accounts": accounts
    }

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
