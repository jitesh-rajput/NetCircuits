from rest_framework import serializers
from .models import Location, Site, Vendor, Circuit, CircuitFinancials, ContractDetails, CircuitOrder, OrderComment, BillingAccount, Invoice, InvoiceItem

class BillingAccountSerializer(serializers.ModelSerializer):
    vendor_name = serializers.CharField(source='vendor.name', read_only=True)
    class Meta:
        model = BillingAccount
        fields = '__all__'

class LocationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Location
        fields = '__all__'

class SiteSerializer(serializers.ModelSerializer):
    location_details = LocationSerializer(source='location', read_only=True)
    
    class Meta:
        model = Site
        fields = '__all__'

class VendorSerializer(serializers.ModelSerializer):
    class Meta:
        model = Vendor
        fields = '__all__'

class CircuitFinancialsSerializer(serializers.ModelSerializer):
    class Meta:
        model = CircuitFinancials
        exclude = ('circuit',)
        read_only_fields = ('total_cost',)

class ContractDetailsSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContractDetails
        exclude = ('circuit',)

class CircuitSerializer(serializers.ModelSerializer):
    financials = CircuitFinancialsSerializer(required=False)
    contracts = ContractDetailsSerializer(many=True, required=False)
    vendor_details = VendorSerializer(source='vendor', read_only=True)
    endpoint_a_details = SiteSerializer(source='endpoint_a', read_only=True)
    endpoint_b_details = SiteSerializer(source='endpoint_b', read_only=True)
    billing_account_details = BillingAccountSerializer(source='billing_account', read_only=True)

    class Meta:
        model = Circuit
        fields = '__all__'
        
    def create(self, validated_data):
        financials_data = validated_data.pop('financials', None)
        contracts_data = validated_data.pop('contracts', [])
        
        circuit = Circuit.objects.create(**validated_data)
        
        if financials_data:
            CircuitFinancials.objects.create(circuit=circuit, **financials_data)
            
        for contract_data in contracts_data:
            ContractDetails.objects.create(circuit=circuit, **contract_data)
            
        return circuit
        
    def update(self, instance, validated_data):
        financials_data = validated_data.pop('financials', None)
        contracts_data = validated_data.pop('contracts', None)
        
        # Update circuit fields
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        
        # Update or create financials
        if financials_data is not None:
            if hasattr(instance, 'financials'):
                for attr, value in financials_data.items():
                    setattr(instance.financials, attr, value)
                instance.financials.save()
            else:
                CircuitFinancials.objects.create(circuit=instance, **financials_data)
                
        # Update contracts (simplified: we'll just support creating new ones or keeping existing)
        # In a real production app, you might want full sync logic here.
        if contracts_data is not None:
            for contract_data in contracts_data:
                ContractDetails.objects.create(circuit=instance, **contract_data)
                
        return instance

class OrderCommentSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderComment
        fields = '__all__'

class CircuitOrderSerializer(serializers.ModelSerializer):
    comments = OrderCommentSerializer(many=True, read_only=True)
    circuit_details = CircuitSerializer(source='circuit', read_only=True)

    class Meta:
        model = CircuitOrder
        fields = '__all__'

class InvoiceItemSerializer(serializers.ModelSerializer):
    circuit_details = CircuitSerializer(source='circuit', read_only=True)
    class Meta:
        model = InvoiceItem
        fields = '__all__'

class InvoiceSerializer(serializers.ModelSerializer):
    items = InvoiceItemSerializer(many=True, required=False)
    billing_account_details = BillingAccountSerializer(source='billing_account', read_only=True)

    class Meta:
        model = Invoice
        fields = '__all__'

    def create(self, validated_data):
        items_data = validated_data.pop('items', [])
        invoice = Invoice.objects.create(**validated_data)
        for item_data in items_data:
            InvoiceItem.objects.create(invoice=invoice, **item_data)
        return invoice

    def update(self, instance, validated_data):
        items_data = validated_data.pop('items', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if items_data is not None:
            instance.items.all().delete()
            for item_data in items_data:
                InvoiceItem.objects.create(invoice=instance, **item_data)
        return instance
