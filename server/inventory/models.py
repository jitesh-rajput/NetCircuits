from django.db import models
from django.db.models.signals import post_save
from django.dispatch import receiver

class Location(models.Model):
    region = models.CharField(max_length=100)
    country = models.CharField(max_length=100)
    city = models.CharField(max_length=100)

    def __str__(self):
        return f"{self.city}, {self.country} ({self.region})"

class Site(models.Model):
    location = models.ForeignKey(Location, on_delete=models.CASCADE, related_name='sites')
    name = models.CharField(max_length=200, null=True, blank=True)
    address = models.TextField()
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)

    def __str__(self):
        return f"{self.name or self.address} - {self.location.city}"

class Vendor(models.Model):
    name = models.CharField(max_length=200, unique=True)
    details = models.TextField(blank=True, null=True)

    def __str__(self):
        return self.name

class BillingAccount(models.Model):
    CYCLE_CHOICES = (
        ('Monthly', 'Monthly'),
        ('Quarterly', 'Quarterly'),
    )
    account_number = models.CharField(max_length=100, unique=True)
    vendor = models.ForeignKey(Vendor, on_delete=models.CASCADE, related_name='billing_accounts')
    billing_cycle = models.CharField(max_length=20, choices=CYCLE_CHOICES, default='Monthly')
    currency = models.CharField(max_length=10, default='USD')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.account_number} ({self.vendor.name})"

class Circuit(models.Model):
    CIRCUIT_TYPES = (
        ('MPLS', 'MPLS'),
        ('Internet', 'Internet'),
        ('SDWAN', 'SDWAN'),
        ('Point-to-Point', 'Point-to-Point'),
        ('Other', 'Other'),
    )
    STATUS_CHOICES = (
        ('Active', 'Active'),
        ('Ceased', 'Ceased'),
        ('Under Construction', 'Under Construction'),
    )

    circuit_id = models.CharField(max_length=100, unique=True)
    type = models.CharField(max_length=50, choices=CIRCUIT_TYPES)
    vendor = models.ForeignKey(Vendor, on_delete=models.PROTECT, related_name='circuits')
    status = models.CharField(max_length=50, choices=STATUS_CHOICES)
    install_date = models.DateField(null=True, blank=True)
    cease_date = models.DateField(null=True, blank=True)
    bandwidth_mbps = models.IntegerField(help_text="Bandwidth in Mbps")
    endpoint_a = models.ForeignKey(Site, on_delete=models.PROTECT, related_name='circuits_a')
    endpoint_b = models.ForeignKey(Site, on_delete=models.PROTECT, related_name='circuits_b')
    last_mile_provider = models.ForeignKey(Vendor, on_delete=models.SET_NULL, null=True, blank=True, related_name='last_mile_circuits')
    billing_account = models.ForeignKey(BillingAccount, on_delete=models.SET_NULL, null=True, blank=True, related_name='circuits')

    def __str__(self):
        return f"{self.circuit_id} ({self.type})"

class CircuitFinancials(models.Model):
    BILLING_PERIODS = (
        ('Monthly', 'Monthly'),
        ('Quarterly', 'Quarterly'),
        ('Yearly', 'Yearly'),
    )
    circuit = models.OneToOneField(Circuit, on_delete=models.CASCADE, related_name='financials')
    base_cost = models.DecimalField(max_digits=12, decimal_places=2)
    tax_percentage = models.DecimalField(max_digits=5, decimal_places=2, default=0.0)
    other_cost = models.DecimalField(max_digits=12, decimal_places=2, default=0.0)
    total_cost = models.DecimalField(max_digits=12, decimal_places=2)
    currency = models.CharField(max_length=10, default='USD')
    billing_period = models.CharField(max_length=20, choices=BILLING_PERIODS, default='Monthly')

    def __str__(self):
        return f"{self.circuit.circuit_id} - {self.total_cost} {self.currency}"

    def save(self, *args, **kwargs):
        tax_amount = (self.base_cost * self.tax_percentage) / 100
        self.total_cost = self.base_cost + tax_amount + self.other_cost
        super().save(*args, **kwargs)

class ContractDetails(models.Model):
    CONTRACT_TYPES = (
        ('Fixed', 'Fixed'),
        ('Month to Month', 'Month to Month'),
    )
    circuit = models.ForeignKey(Circuit, on_delete=models.CASCADE, related_name='contracts')
    contract_type = models.CharField(max_length=50, choices=CONTRACT_TYPES)
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)
    coupa_number = models.CharField(max_length=100)
    budget_reference = models.CharField(max_length=200, blank=True, null=True)
    spend_remaining = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.coupa_number} for {self.circuit.circuit_id}"

class CircuitOrder(models.Model):
    ORDER_TYPES = (
        ('New', 'New Circuit'),
        ('Cease', 'Cease Circuit'),
    )
    order_type = models.CharField(max_length=20, choices=ORDER_TYPES)
    circuit = models.ForeignKey(Circuit, on_delete=models.CASCADE, related_name='orders')
    current_stage = models.CharField(max_length=50)
    status = models.CharField(max_length=20, choices=(
        ('In Progress', 'In Progress'),
        ('Completed', 'Completed'),
        ('Cancelled', 'Cancelled'),
    ), default='In Progress')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']

    def __str__(self):
        return f"{self.order_type} Order for {self.circuit.circuit_id}"

class OrderComment(models.Model):
    order = models.ForeignKey(CircuitOrder, on_delete=models.CASCADE, related_name='comments')
    stage = models.CharField(max_length=50)
    comment = models.TextField()
    author = models.CharField(max_length=100, default='User')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Comment by {self.author} at {self.stage}"

@receiver(post_save, sender=Circuit)
def create_circuit_order(sender, instance, created, **kwargs):
    if instance.status == 'Under Construction':
        CircuitOrder.objects.get_or_create(
            circuit=instance,
            order_type='New',
            defaults={'current_stage': 'Quotes Request', 'status': 'In Progress'}
        )
    elif instance.status == 'Ceased':
        if not CircuitOrder.objects.filter(circuit=instance, order_type='Cease').exists():
            CircuitOrder.objects.create(
                circuit=instance,
                order_type='Cease',
                current_stage='Cease Requested',
                status='In Progress'
            )

class Invoice(models.Model):
    STATUS_CHOICES = (
        ('In Review', 'In Review'),
        ('Approved', 'Approved'),
        ('Rejected', 'Rejected'),
        ('Paid', 'Paid'),
    )
    invoice_number = models.CharField(max_length=100, unique=True)
    billing_account = models.ForeignKey(BillingAccount, on_delete=models.CASCADE, related_name='invoices')
    billing_period = models.CharField(max_length=20)
    total_amount = models.DecimalField(max_digits=12, decimal_places=2)
    issue_date = models.DateField()
    due_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='In Review')
    reviewer_comment = models.TextField(blank=True, null=True)
    discrepancy_found = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Invoice {self.invoice_number} ({self.billing_period})"

class InvoiceItem(models.Model):
    invoice = models.ForeignKey(Invoice, on_delete=models.CASCADE, related_name='items')
    circuit = models.ForeignKey(Circuit, on_delete=models.CASCADE, related_name='invoice_items')
    billed_amount = models.DecimalField(max_digits=12, decimal_places=2)
    expected_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0.0)
    discrepancy_found = models.BooleanField(default=False)
    discrepancy_reason = models.TextField(blank=True, null=True)
    reviewer_comment = models.TextField(blank=True, null=True)

    def __str__(self):
        return f"{self.circuit.circuit_id} on Invoice {self.invoice.invoice_number}"

    def save(self, *args, **kwargs):
        try:
            financials = self.circuit.financials
            self.expected_amount = financials.total_cost
        except Exception:
            self.expected_amount = 0.00
        
        if self.billed_amount != self.expected_amount:
            self.discrepancy_found = True
            diff = self.billed_amount - self.expected_amount
            self.discrepancy_reason = f"Billed amount {self.billed_amount} does not match expected database amount {self.expected_amount} (Diff: {'+' if diff > 0 else ''}{diff})"
        else:
            self.discrepancy_found = False
            self.discrepancy_reason = ""
            
        super().save(*args, **kwargs)
        
        parent_invoice = self.invoice
        has_discrepancy = parent_invoice.items.filter(discrepancy_found=True).exists() or self.discrepancy_found
        if parent_invoice.discrepancy_found != has_discrepancy:
            parent_invoice.discrepancy_found = has_discrepancy
            parent_invoice.save()
