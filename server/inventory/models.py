from django.db import models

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
