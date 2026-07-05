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
        fields = '__all__'
        read_only_fields = ('total_cost',)

class ContractDetailsSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContractDetails
        fields = '__all__'

class CircuitSerializer(serializers.ModelSerializer):
    financials = CircuitFinancialsSerializer(read_only=True)
    contracts = ContractDetailsSerializer(many=True, read_only=True)
    vendor_details = VendorSerializer(source='vendor', read_only=True)
    endpoint_a_details = SiteSerializer(source='endpoint_a', read_only=True)
    endpoint_b_details = SiteSerializer(source='endpoint_b', read_only=True)

    class Meta:
        model = Circuit
        fields = '__all__'
