<?php

namespace Database\Seeders;

use App\Models\PayrollDeductionConfig;
use Illuminate\Database\Seeder;

class PayrollDeductionSeeder extends Seeder
{
    public function run(): void
    {
        $deductions = [
            [
                'code' => 'SSS',
                'name' => 'Social Security System',
                'category' => 'mandatory',
                'calculation_type' => 'bracket',
                'sort_order' => 10,
                'rules' => [
                    'meta' => [
                        'source' => 'https://www.sss.gov.ph/sss-contribution-table/',
                        'version' => 'ph-2025-default',
                        'frequency' => 'monthly',
                        'proration' => 'per_cutoff_equal',
                    ],
                    'employee_share_field' => 'employee_share',
                    'employer_share_field' => 'employer_share',
                    'salary_brackets' => [
                        ['min' => 0, 'max' => 5249.99, 'salary_credit' => 5000, 'employee_share' => 250, 'employer_share' => 500],
                        ['min' => 5250, 'max' => 5749.99, 'salary_credit' => 5500, 'employee_share' => 275, 'employer_share' => 550],
                        ['min' => 5750, 'max' => 6249.99, 'salary_credit' => 6000, 'employee_share' => 300, 'employer_share' => 600],
                        ['min' => 6250, 'max' => 6749.99, 'salary_credit' => 6500, 'employee_share' => 325, 'employer_share' => 650],
                        ['min' => 6750, 'max' => 7249.99, 'salary_credit' => 7000, 'employee_share' => 350, 'employer_share' => 700],
                        ['min' => 7250, 'max' => 7749.99, 'salary_credit' => 7500, 'employee_share' => 375, 'employer_share' => 750],
                        ['min' => 7750, 'max' => 8249.99, 'salary_credit' => 8000, 'employee_share' => 400, 'employer_share' => 800],
                        ['min' => 8250, 'max' => 8749.99, 'salary_credit' => 8500, 'employee_share' => 425, 'employer_share' => 850],
                        ['min' => 8750, 'max' => 9249.99, 'salary_credit' => 9000, 'employee_share' => 450, 'employer_share' => 900],
                        ['min' => 9250, 'max' => 9749.99, 'salary_credit' => 9500, 'employee_share' => 475, 'employer_share' => 950],
                        ['min' => 9750, 'max' => 10249.99, 'salary_credit' => 10000, 'employee_share' => 500, 'employer_share' => 1000],
                        ['min' => 10250, 'max' => 10749.99, 'salary_credit' => 10500, 'employee_share' => 525, 'employer_share' => 1050],
                        ['min' => 10750, 'max' => 11249.99, 'salary_credit' => 11000, 'employee_share' => 550, 'employer_share' => 1100],
                        ['min' => 11250, 'max' => 11749.99, 'salary_credit' => 11500, 'employee_share' => 575, 'employer_share' => 1150],
                        ['min' => 11750, 'max' => 12249.99, 'salary_credit' => 12000, 'employee_share' => 600, 'employer_share' => 1200],
                        ['min' => 12250, 'max' => 12749.99, 'salary_credit' => 12500, 'employee_share' => 625, 'employer_share' => 1250],
                        ['min' => 12750, 'max' => 13249.99, 'salary_credit' => 13000, 'employee_share' => 650, 'employer_share' => 1300],
                        ['min' => 13250, 'max' => 13749.99, 'salary_credit' => 13500, 'employee_share' => 675, 'employer_share' => 1350],
                        ['min' => 13750, 'max' => 14249.99, 'salary_credit' => 14000, 'employee_share' => 700, 'employer_share' => 1400],
                        ['min' => 14250, 'max' => 14749.99, 'salary_credit' => 14500, 'employee_share' => 725, 'employer_share' => 1450],
                        ['min' => 14750, 'max' => 15249.99, 'salary_credit' => 15000, 'employee_share' => 750, 'employer_share' => 1500],
                        ['min' => 15250, 'max' => 15749.99, 'salary_credit' => 15500, 'employee_share' => 775, 'employer_share' => 1550],
                        ['min' => 15750, 'max' => 16249.99, 'salary_credit' => 16000, 'employee_share' => 800, 'employer_share' => 1600],
                        ['min' => 16250, 'max' => 16749.99, 'salary_credit' => 16500, 'employee_share' => 825, 'employer_share' => 1650],
                        ['min' => 16750, 'max' => 17249.99, 'salary_credit' => 17000, 'employee_share' => 850, 'employer_share' => 1700],
                        ['min' => 17250, 'max' => 17749.99, 'salary_credit' => 17500, 'employee_share' => 875, 'employer_share' => 1750],
                        ['min' => 17750, 'max' => 18249.99, 'salary_credit' => 18000, 'employee_share' => 900, 'employer_share' => 1800],
                        ['min' => 18250, 'max' => 18749.99, 'salary_credit' => 18500, 'employee_share' => 925, 'employer_share' => 1850],
                        ['min' => 18750, 'max' => 19249.99, 'salary_credit' => 19000, 'employee_share' => 950, 'employer_share' => 1900],
                        ['min' => 19250, 'max' => 19749.99, 'salary_credit' => 19500, 'employee_share' => 975, 'employer_share' => 1950],
                        ['min' => 19750, 'max' => 20249.99, 'salary_credit' => 20000, 'employee_share' => 1000, 'employer_share' => 2000],
                        ['min' => 20250, 'max' => 20749.99, 'salary_credit' => 20500, 'employee_share' => 1025, 'employer_share' => 2050],
                        ['min' => 20750, 'max' => 21249.99, 'salary_credit' => 21000, 'employee_share' => 1050, 'employer_share' => 2100],
                        ['min' => 21250, 'max' => 21749.99, 'salary_credit' => 21500, 'employee_share' => 1075, 'employer_share' => 2150],
                        ['min' => 21750, 'max' => 22249.99, 'salary_credit' => 22000, 'employee_share' => 1100, 'employer_share' => 2200],
                        ['min' => 22250, 'max' => 22749.99, 'salary_credit' => 22500, 'employee_share' => 1125, 'employer_share' => 2250],
                        ['min' => 22750, 'max' => 23249.99, 'salary_credit' => 23000, 'employee_share' => 1150, 'employer_share' => 2300],
                        ['min' => 23250, 'max' => 23749.99, 'salary_credit' => 23500, 'employee_share' => 1175, 'employer_share' => 2350],
                        ['min' => 23750, 'max' => 24249.99, 'salary_credit' => 24000, 'employee_share' => 1200, 'employer_share' => 2400],
                        ['min' => 24250, 'max' => 24749.99, 'salary_credit' => 24500, 'employee_share' => 1225, 'employer_share' => 2450],
                        ['min' => 24750, 'max' => 25249.99, 'salary_credit' => 25000, 'employee_share' => 1250, 'employer_share' => 2500],
                        ['min' => 25250, 'max' => 25749.99, 'salary_credit' => 25500, 'employee_share' => 1275, 'employer_share' => 2550],
                        ['min' => 25750, 'max' => 26249.99, 'salary_credit' => 26000, 'employee_share' => 1300, 'employer_share' => 2600],
                        ['min' => 26250, 'max' => 26749.99, 'salary_credit' => 26500, 'employee_share' => 1325, 'employer_share' => 2650],
                        ['min' => 26750, 'max' => 27249.99, 'salary_credit' => 27000, 'employee_share' => 1350, 'employer_share' => 2700],
                        ['min' => 27250, 'max' => 27749.99, 'salary_credit' => 27500, 'employee_share' => 1375, 'employer_share' => 2750],
                        ['min' => 27750, 'max' => 28249.99, 'salary_credit' => 28000, 'employee_share' => 1400, 'employer_share' => 2800],
                        ['min' => 28250, 'max' => 28749.99, 'salary_credit' => 28500, 'employee_share' => 1425, 'employer_share' => 2850],
                        ['min' => 28750, 'max' => 29249.99, 'salary_credit' => 29000, 'employee_share' => 1450, 'employer_share' => 2900],
                        ['min' => 29250, 'max' => 29749.99, 'salary_credit' => 29500, 'employee_share' => 1475, 'employer_share' => 2950],
                        ['min' => 29750, 'max' => 30249.99, 'salary_credit' => 30000, 'employee_share' => 1500, 'employer_share' => 3000],
                        ['min' => 30250, 'max' => 30749.99, 'salary_credit' => 30500, 'employee_share' => 1525, 'employer_share' => 3050],
                        ['min' => 30750, 'max' => 31249.99, 'salary_credit' => 31000, 'employee_share' => 1550, 'employer_share' => 3100],
                        ['min' => 31250, 'max' => 31749.99, 'salary_credit' => 31500, 'employee_share' => 1575, 'employer_share' => 3150],
                        ['min' => 31750, 'max' => 32249.99, 'salary_credit' => 32000, 'employee_share' => 1600, 'employer_share' => 3200],
                        ['min' => 32250, 'max' => 32749.99, 'salary_credit' => 32500, 'employee_share' => 1625, 'employer_share' => 3250],
                        ['min' => 32750, 'max' => 33249.99, 'salary_credit' => 33000, 'employee_share' => 1650, 'employer_share' => 3300],
                        ['min' => 33250, 'max' => 33749.99, 'salary_credit' => 33500, 'employee_share' => 1675, 'employer_share' => 3350],
                        ['min' => 33750, 'max' => 34249.99, 'salary_credit' => 34000, 'employee_share' => 1700, 'employer_share' => 3400],
                        ['min' => 34250, 'max' => 34749.99, 'salary_credit' => 34500, 'employee_share' => 1725, 'employer_share' => 3450],
                        ['min' => 34750, 'max' => null, 'salary_credit' => 35000, 'employee_share' => 1750, 'employer_share' => 3500],
                    ],
                ],
            ],
            [
                'code' => 'PHIC',
                'name' => 'PhilHealth',
                'category' => 'mandatory',
                'calculation_type' => 'percentage',
                'sort_order' => 20,
                'rules' => [
                    'meta' => [
                        'source' => 'https://www.philhealth.gov.ph/news/2025/circ2025-0001.pdf',
                        'version' => 'ph-2025-default',
                        'frequency' => 'monthly',
                        'proration' => 'per_cutoff_equal',
                    ],
                    'salary_floor' => 10000,
                    'salary_ceiling' => 100000,
                    'rate' => 0.05,
                    'employee_share_ratio' => 0.5,
                    'employer_share_ratio' => 0.5,
                ],
            ],
            [
                'code' => 'HDMF',
                'name' => 'Pag-IBIG Fund',
                'category' => 'mandatory',
                'calculation_type' => 'percentage_with_cap',
                'sort_order' => 30,
                'rules' => [
                    'meta' => [
                        'source' => 'https://www.pagibigfund.gov.ph/document/pdf/circulars/provident/HDMF%20Circular%20No.%20274%20-%20Revised%20Guidelines%20on%20Pag-IBIG%20Fund%20Membership.pdf',
                        'version' => 'ph-default',
                        'frequency' => 'monthly',
                        'proration' => 'per_cutoff_equal',
                    ],
                    'salary_threshold' => 1500,
                    'low_employee_rate' => 0.01,
                    'high_employee_rate' => 0.02,
                    'employer_rate' => 0.02,
                    'salary_ceiling' => 5000,
                ],
            ],
        ];

        foreach ($deductions as $deduction) {
            PayrollDeductionConfig::query()->updateOrCreate(
                ['code' => $deduction['code']],
                $deduction,
            );
        }
    }
}
