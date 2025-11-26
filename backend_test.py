import requests
import sys
import json
from datetime import datetime

class CarbonRegistryAPITester:
    def __init__(self, base_url="https://carbon-registry-3.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []
        self.created_companies = []
        self.created_accounts = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name} - PASSED")
        else:
            print(f"❌ {name} - FAILED: {details}")
        
        self.test_results.append({
            "test": name,
            "success": success,
            "details": details
        })

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        if headers is None:
            headers = {'Content-Type': 'application/json'}

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)

            success = response.status_code == expected_status
            details = f"Status: {response.status_code}"
            
            if not success:
                details += f" (Expected: {expected_status})"
                if response.text:
                    try:
                        error_data = response.json()
                        details += f" - {error_data.get('detail', response.text)}"
                    except:
                        details += f" - {response.text[:100]}"

            self.log_test(name, success, details)
            return success, response.json() if success and response.text else {}

        except Exception as e:
            self.log_test(name, False, f"Exception: {str(e)}")
            return False, {}

    def test_root_endpoint(self):
        """Test root API endpoint"""
        return self.run_test("Root API", "GET", "", 200)

    def test_company_creation(self):
        """Test company creation with valid data"""
        test_company = {
            "name": f"Test Company {datetime.now().strftime('%H%M%S')}",
            "bin": "123456789012"
        }
        success, response = self.run_test("Create Company", "POST", "companies", 200, test_company)
        if success:
            self.created_companies.append(response)
        return success, response

    def test_company_creation_invalid_bin(self):
        """Test company creation with invalid BIN"""
        test_company = {
            "name": "Invalid BIN Company",
            "bin": "12345"  # Too short
        }
        return self.run_test("Create Company (Invalid BIN)", "POST", "companies", 422, test_company)

    def test_company_creation_duplicate_bin(self):
        """Test company creation with duplicate BIN"""
        if not self.created_companies:
            return False, {}
        
        duplicate_company = {
            "name": "Duplicate BIN Company",
            "bin": self.created_companies[0]["bin"]
        }
        return self.run_test("Create Company (Duplicate BIN)", "POST", "companies", 400, duplicate_company)

    def test_get_companies(self):
        """Test getting all companies"""
        return self.run_test("Get Companies", "GET", "companies", 200)

    def test_get_company_by_id(self):
        """Test getting company by ID"""
        if not self.created_companies:
            return False, {}
        
        company_id = self.created_companies[0]["id"]
        return self.run_test("Get Company by ID", "GET", f"companies/{company_id}", 200)

    def test_get_company_by_bin(self):
        """Test getting company by BIN"""
        if not self.created_companies:
            return False, {}
        
        company_bin = self.created_companies[0]["bin"]
        return self.run_test("Get Company by BIN", "GET", f"companies/bin/{company_bin}", 200)

    def test_account_creation(self):
        """Test account creation"""
        if not self.created_companies:
            return False, {}
        
        test_account = {
            "company_id": self.created_companies[0]["id"],
            "account_type": "carbon",
            "custom_name": "Test Carbon Account"
        }
        success, response = self.run_test("Create Account", "POST", "accounts", 200, test_account)
        if success:
            self.created_accounts.append(response)
        return success, response

    def test_account_creation_offset(self):
        """Test offset account creation"""
        if not self.created_companies:
            return False, {}
        
        test_account = {
            "company_id": self.created_companies[0]["id"],
            "account_type": "offset",
            "custom_name": "Test Offset Account"
        }
        success, response = self.run_test("Create Offset Account", "POST", "accounts", 200, test_account)
        if success:
            self.created_accounts.append(response)
        return success, response

    def test_account_creation_invalid_type(self):
        """Test account creation with invalid type"""
        if not self.created_companies:
            return False, {}
        
        test_account = {
            "company_id": self.created_companies[0]["id"],
            "account_type": "invalid",
            "custom_name": "Invalid Account"
        }
        return self.run_test("Create Account (Invalid Type)", "POST", "accounts", 422, test_account)

    def test_get_accounts(self):
        """Test getting all accounts"""
        return self.run_test("Get Accounts", "GET", "accounts", 200)

    def test_get_accounts_by_company(self):
        """Test getting accounts filtered by company"""
        if not self.created_companies:
            return False, {}
        
        company_id = self.created_companies[0]["id"]
        return self.run_test("Get Accounts by Company", "GET", f"accounts?company_id={company_id}", 200)

    def test_unit_issuance(self):
        """Test unit issuance"""
        if not self.created_accounts:
            return False, {}
        
        # Find a carbon account for quota units
        carbon_account = next((acc for acc in self.created_accounts if acc["account_type"] == "carbon"), None)
        if not carbon_account:
            return False, {}
        
        test_unit = {
            "account_id": carbon_account["id"],
            "unit_type": "quota",
            "year_issued": 2024,
            "year_expiration": 2030,
            "quantity": 5
        }
        return self.run_test("Issue Units", "POST", "units", 200, test_unit)

    def test_unit_issuance_offset(self):
        """Test offset unit issuance"""
        if not self.created_accounts:
            return False, {}
        
        # Find an offset account
        offset_account = next((acc for acc in self.created_accounts if acc["account_type"] == "offset"), None)
        if not offset_account:
            return False, {}
        
        test_unit = {
            "account_id": offset_account["id"],
            "unit_type": "offset",
            "year_issued": 2024,
            "quantity": 3
        }
        return self.run_test("Issue Offset Units", "POST", "units", 200, test_unit)

    def test_unit_issuance_mismatch(self):
        """Test unit issuance with account type mismatch"""
        if not self.created_accounts:
            return False, {}
        
        # Try to issue quota units to offset account
        offset_account = next((acc for acc in self.created_accounts if acc["account_type"] == "offset"), None)
        if not offset_account:
            return False, {}
        
        test_unit = {
            "account_id": offset_account["id"],
            "unit_type": "quota",  # Wrong type for offset account
            "year_issued": 2024,
            "quantity": 1
        }
        return self.run_test("Issue Units (Type Mismatch)", "POST", "units", 400, test_unit)

    def test_get_units(self):
        """Test getting all units"""
        return self.run_test("Get Units", "GET", "units", 200)

    def test_internal_transfer(self):
        """Test internal transfer between accounts"""
        if len(self.created_accounts) < 2:
            return False, {}
        
        # Find two accounts of same type and company
        carbon_accounts = [acc for acc in self.created_accounts if acc["account_type"] == "carbon"]
        if len(carbon_accounts) < 2:
            return False, {}
        
        transfer_data = {
            "from_account_id": carbon_accounts[0]["id"],
            "to_account_id": carbon_accounts[1]["id"] if len(carbon_accounts) > 1 else carbon_accounts[0]["id"],
            "quantity": 1
        }
        
        # Create second carbon account if needed
        if len(carbon_accounts) < 2:
            test_account = {
                "company_id": self.created_companies[0]["id"],
                "account_type": "carbon",
                "custom_name": "Second Carbon Account"
            }
            success, response = self.run_test("Create Second Carbon Account", "POST", "accounts", 200, test_account)
            if success:
                self.created_accounts.append(response)
                transfer_data["to_account_id"] = response["id"]
        
        return self.run_test("Internal Transfer", "POST", "transfers/internal", 200, transfer_data)

    def test_get_transactions(self):
        """Test getting transaction history"""
        return self.run_test("Get Transactions", "GET", "transactions", 200)

    def test_get_stats(self):
        """Test getting statistics"""
        return self.run_test("Get Statistics", "GET", "stats", 200)

    def test_get_company_balances(self):
        """Test getting company balances"""
        if not self.created_companies:
            return False, {}
        
        company_id = self.created_companies[0]["id"]
        return self.run_test("Get Company Balances", "GET", f"companies/{company_id}/balances", 200)

    def cleanup(self):
        """Clean up created test data"""
        print("\n🧹 Cleaning up test data...")
        
        # Delete created companies (this will cascade delete accounts)
        for company in self.created_companies:
            try:
                response = requests.delete(f"{self.base_url}/companies/{company['id']}")
                if response.status_code == 200:
                    print(f"✅ Deleted company: {company['name']}")
                else:
                    print(f"❌ Failed to delete company: {company['name']}")
            except Exception as e:
                print(f"❌ Error deleting company {company['name']}: {str(e)}")

def main():
    print("🧪 Starting Carbon Registry API Tests...")
    print("=" * 50)
    
    tester = CarbonRegistryAPITester()
    
    # Run all tests in sequence
    test_methods = [
        tester.test_root_endpoint,
        tester.test_company_creation,
        tester.test_company_creation_invalid_bin,
        tester.test_company_creation_duplicate_bin,
        tester.test_get_companies,
        tester.test_get_company_by_id,
        tester.test_get_company_by_bin,
        tester.test_account_creation,
        tester.test_account_creation_offset,
        tester.test_account_creation_invalid_type,
        tester.test_get_accounts,
        tester.test_get_accounts_by_company,
        tester.test_unit_issuance,
        tester.test_unit_issuance_offset,
        tester.test_unit_issuance_mismatch,
        tester.test_get_units,
        tester.test_internal_transfer,
        tester.test_get_transactions,
        tester.test_get_stats,
        tester.test_get_company_balances
    ]
    
    for test_method in test_methods:
        try:
            test_method()
        except Exception as e:
            print(f"❌ Test {test_method.__name__} failed with exception: {str(e)}")
    
    # Print summary
    print("\n" + "=" * 50)
    print(f"📊 Test Summary: {tester.tests_passed}/{tester.tests_run} tests passed")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        result = 0
    else:
        print("⚠️  Some tests failed!")
        result = 1
    
    # Cleanup
    tester.cleanup()
    
    return result

if __name__ == "__main__":
    sys.exit(main())