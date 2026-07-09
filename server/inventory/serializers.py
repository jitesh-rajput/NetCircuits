from rest_framework import serializers
from .models import Location, Site, Vendor, Circuit, CircuitFinancials, ContractDetails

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
