import os
import django
import random
from datetime import timedelta, date

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'server.settings')
django.setup()

from inventory.models import Location, Site, Vendor, Circuit, CircuitFinancials, ContractDetails

def seed_db():
    print("Clearing existing circuits (optional, but good for a fresh start if you want exactly 50-60)")
    # We will just append to existing to avoid deleting their manual test data
    
    vendors = list(Vendor.objects.all())
    sites = list(Site.objects.all())
    
    if not vendors or not sites:
        print("Please ensure you have at least some vendors and sites first.")
        return
        
    circuit_types = ['MPLS', 'Internet', 'SDWAN', 'Point-to-Point']
    statuses = ['Active', 'Active', 'Active', 'Active', 'Ceased', 'Under Construction'] # Weight towards active
    bandwidths = [10, 50, 100, 500, 1000, 2000, 10000]
    
    print("Generating 60 random circuits...")
    
    # Start ID from a high number to avoid collisions
    start_id = 5000
    
    for i in range(60):
        c_type = random.choice(circuit_types)
        c_status = random.choice(statuses)
        bw = random.choice(bandwidths)
        vendor = random.choice(vendors)
        
        # Pick two distinct sites
        ep_a = random.choice(sites)
        ep_b = random.choice(sites)
        while ep_a == ep_b and len(sites) > 1:
            ep_b = random.choice(sites)
            
        cid = f"C-{c_type[:3].upper()}-{start_id + i}"
        
        # Random dates
        install_date = date.today() - timedelta(days=random.randint(100, 1000))
        cease_date = None
        if c_status == 'Ceased':
            cease_date = date.today() - timedelta(days=random.randint(1, 90))
            
        circuit = Circuit.objects.create(
            circuit_id=cid,
            type=c_type,
            vendor=vendor,
            status=c_status,
            install_date=install_date,
            cease_date=cease_date,
            bandwidth_mbps=bw,
            endpoint_a=ep_a,
            endpoint_b=ep_b
        )
        
        # Financials
        base_cost = round(random.uniform(500, 5000), 2)
        tax = 10.0
        other = round(random.uniform(0, 200), 2)
        total = base_cost + (base_cost * tax / 100) + other
        
        CircuitFinancials.objects.create(
            circuit=circuit,
            base_cost=base_cost,
            tax_percentage=tax,
            other_cost=other,
            total_cost=total,
            currency='USD',
            billing_period='Monthly'
        )
        
        # Contracts (Only for some)
        if random.choice([True, False]):
            ContractDetails.objects.create(
                circuit=circuit,
                contract_type='Fixed',
                start_date=install_date,
                end_date=install_date + timedelta(days=365*3),
                coupa_number=f"PO-{random.randint(100000, 999999)}",
                budget_reference=f"BUD-{install_date.year}",
                spend_remaining=round(base_cost * 12, 2),
                is_active=(c_status != 'Ceased')
            )
            
    print("Successfully generated 60 random circuits with financials and contracts!")

if __name__ == "__main__":
    seed_db()
