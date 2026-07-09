from celery import shared_task
from .models import ContractDetails, CircuitFinancials
import logging

logger = logging.getLogger(__name__)

@shared_task
def sync_coupa_spend_status():
    """
    Simulated background task to fetch Coupa spend data from the Coupa API.
    In a real implementation, this would use an HTTP client (like `requests`)
    to hit the Coupa endpoints, extract actual spend, and update the 
    spend_remaining and payment status in the database.
    """
    logger.info("Starting Coupa spend synchronization...")
    
    # 1. Fetch active contracts with coupa numbers
    active_contracts = ContractDetails.objects.filter(is_active=True, coupa_number__isnull=False)
    
    for contract in active_contracts:
        try:
            # 2. Simulate API Call to Coupa
            # response = requests.get(f"https://api.coupa.com/api/orders/{contract.coupa_number}", headers=...)
            # data = response.json()
            
            # 3. Simulate processing response (deducting some random spend for demonstration)
            if contract.spend_remaining and contract.spend_remaining > 0:
                # Deduct a simulated monthly payment amount
                contract.spend_remaining -= contract.circuit.financials.total_cost
                contract.save()
                logger.info(f"Updated spend for Coupa: {contract.coupa_number}. Remaining: {contract.spend_remaining}")
                
        except Exception as e:
            logger.error(f"Failed to sync Coupa data for {contract.coupa_number}: {e}")
            
    logger.info("Finished Coupa spend synchronization.")
