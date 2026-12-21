from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pathlib import Path
import json
from datetime import datetime

app = FastAPI(title="MediCare Clinical API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

STORE_PATH = Path(__file__).resolve().parent.parent / "data" / "medicare-db.json"

DEFAULT_MEDICATIONS = [
    {"id": 1, "name": "Levothyroxine 50mcg", "category": "Endocrine / Thyroid", "schedule": "Early Morning (6:30 AM)", "period": "morning", "status": "taken", "stock": 26, "instructions": "Empty stomach, 45 min before tea or breakfast", "lastTakenAt": "06:38 AM"},
    {"id": 2, "name": "Metformin 500mg ER", "category": "Antidiabetic", "schedule": "After Breakfast (8:30 AM)", "period": "morning", "status": "taken", "stock": 22, "instructions": "Take with warm breakfast", "lastTakenAt": "08:42 AM"},
    {"id": 3, "name": "Lisinopril 10mg", "category": "ACE Inhibitor", "schedule": "Morning (9:00 AM)", "period": "morning", "status": "taken", "stock": 18, "instructions": "Check morning BP reading first", "lastTakenAt": "09:05 AM"},
    {"id": 4, "name": "Amlodipine 5mg", "category": "Calcium Channel Blocker", "schedule": "Morning (9:00 AM)", "period": "morning", "status": "pending", "stock": 14, "instructions": "Take with water", "lastTakenAt": None},
    {"id": 5, "name": "Aspirin 81mg (Low Dose)", "category": "Antiplatelet", "schedule": "After Lunch (1:30 PM)", "period": "afternoon", "status": "pending", "stock": 24, "instructions": "Take strictly after lunch", "lastTakenAt": None},
    {"id": 6, "name": "Vitamin D3 1000 IU", "category": "Supplement", "schedule": "After Lunch (2:00 PM)", "period": "afternoon", "status": "pending", "stock": 4, "instructions": "Low stock alert - take with meal", "lastTakenAt": None},
    {"id": 7, "name": "Calcium Carbonate 500mg + D3", "category": "Bone Health Supplement", "schedule": "After Dinner (8:00 PM)", "period": "evening", "status": "pending", "stock": 19, "instructions": "Separate >4h from morning Levothyroxine", "lastTakenAt": None},
    {"id": 8, "name": "Atorvastatin 20mg", "category": "Statin / Lipid Lowering", "schedule": "Bedtime (9:30 PM)", "period": "night", "status": "pending", "stock": 3, "instructions": "Avoid grapefruit juice", "lastTakenAt": None},
]


def load_store():
    if STORE_PATH.exists():
        try:
            return json.loads(STORE_PATH.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {"medications": DEFAULT_MEDICATIONS, "vitals": []}


def save_store(data):
    STORE_PATH.parent.mkdir(parents=True, exist_ok=True)
    data["updatedAt"] = datetime.utcnow().isoformat()
    STORE_PATH.write_text(json.dumps(data, indent=2), encoding="utf-8")


class MedicationItem(BaseModel):
    name: str
    schedule: str
    stock: int = 30
    instructions: str = "Take as directed"


class AgeCheckRequest(BaseModel):
    medication_name: str
    age: int


class VitalLog(BaseModel):
    blood_pressure: str
    blood_sugar: str
    notes: str = ""


@app.get("/api/medications")
def get_medications():
    return load_store().get("medications", [])


@app.post("/api/medications")
def add_medication(item: MedicationItem):
    store = load_store()
    meds = store.get("medications", [])
    new_id = max([m.get("id", 0) for m in meds], default=0) + 1
    new_med = {
        "id": new_id,
        "name": item.name,
        "category": "Prescribed Medication",
        "schedule": item.schedule,
        "period": "morning",
        "stock": item.stock,
        "instructions": item.instructions,
        "status": "pending",
        "lastTakenAt": None,
    }
    meds.append(new_med)
    store["medications"] = meds
    save_store(store)
    return new_med


@app.put("/api/medications/{med_id}/toggle")
def toggle_medication(med_id: int):
    store = load_store()
    for med in store.get("medications", []):
        if med["id"] == med_id:
            if med["status"] == "pending":
                med["status"] = "taken"
                med["stock"] = max(0, med["stock"] - 1)
                med["lastTakenAt"] = datetime.now().strftime("%I:%M %p")
            else:
                med["status"] = "pending"
                med["stock"] += 1
                med["lastTakenAt"] = None
            save_store(store)
            return med
    return {"error": "Medication not found"}


@app.delete("/api/medications/{med_id}")
def delete_medication(med_id: int):
    store = load_store()
    store["medications"] = [m for m in store.get("medications", []) if m["id"] != med_id]
    save_store(store)
    return {"success": True}


@app.get("/api/vitals")
def get_vitals():
    return load_store().get("vitals", [])


@app.post("/api/vitals")
def log_vital(vital: VitalLog):
    store = load_store()
    vitals = store.get("vitals", [])
    vitals.append({
        "id": len(vitals) + 101,
        "date": datetime.now().strftime("%b %d"),
        "recordedAt": datetime.now().strftime("%I:%M %p"),
        "blood_pressure": vital.blood_pressure,
        "blood_sugar": vital.blood_sugar,
        "notes": vital.notes,
    })
    store["vitals"] = vitals
    save_store(store)
    return {"success": True, "vitals": vitals}


@app.post("/api/check-age-safety")
def check_age_safety(req: AgeCheckRequest):
    med = req.medication_name.strip().lower()
    age = req.age
    if age < 16 and "aspirin" in med:
        return {
            "safe": False,
            "severity": "critical",
            "warning": f"Contraindicated for age {age}: Aspirin carries Reye's Syndrome risk.",
            "recommendation": "Avoid Aspirin under age 16; consult a pediatrician.",
        }
    if age >= 65:
        beers_list = ["benadryl", "diphenhydramine", "diazepam", "valium", "xanax", "alprazolam", "zolpidem", "indomethacin", "ibuprofen"]
        if any(drug in med for drug in beers_list):
            return {
                "safe": False,
                "severity": "critical",
                "warning": f"AGS Beers Criteria Alert (Age {age}): Elevated fall, sedation, or GI risk.",
                "recommendation": "Ask prescribing physician for a safer geriatric alternative.",
            }
    return {
        "safe": True,
        "severity": "safe",
        "warning": f"No major age-based contraindications flagged for age {age}.",
        "recommendation": "Follow prescribed dosage and meal timing.",
    }


@app.get("/api/check-interactions")
def check_interactions():
    names = [m["name"].lower() for m in load_store().get("medications", [])]
    interactions = []
    has_aspirin = any("aspirin" in n for n in names)
    has_ibuprofen = any("ibuprofen" in n for n in names)
    has_warfarin = any("warfarin" in n or "blood thinner" in n for n in names)
    if has_aspirin and has_ibuprofen:
        interactions.append({"severity": "critical", "title": "Duplicate NSAID Therapy", "detail": "Combining Aspirin and Ibuprofen increases GI bleeding risk."})
    if (has_aspirin or has_ibuprofen) and has_warfarin:
        interactions.append({"severity": "critical", "title": "NSAID + Anticoagulant Risk", "detail": "Severely increases hemorrhage risk."})
    return {"interactions": interactions}
