<?php

namespace App\Services;

use App\Models\PayrollDeductionConfig;
use Illuminate\Support\Collection;

class PayrollDeductionService
{
    public function activeConfigs(): Collection
    {
        return PayrollDeductionConfig::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();
    }

    public function computeForSalary(float $monthlySalary, string $cutoffKey = 'custom'): array
    {
        return $this->activeConfigs()
            ->map(fn (PayrollDeductionConfig $config) => $this->computeConfig($config, $monthlySalary, $cutoffKey))
            ->values()
            ->all();
    }

    public function computeConfig(PayrollDeductionConfig $config, float $monthlySalary, string $cutoffKey = 'custom'): array
    {
        $rules = is_array($config->rules) ? $config->rules : [];
        $computation = match ($config->calculation_type) {
            'bracket' => $this->computeBracket($config, $rules, $monthlySalary),
            'percentage' => $this->computePercentage($config, $rules, $monthlySalary),
            'percentage_with_cap' => $this->computePercentageWithCap($config, $rules, $monthlySalary),
            default => $this->emptyResult($config, $monthlySalary, $rules),
        };

        if (in_array($cutoffKey, ['first_half', 'second_half'], true)
            && (($rules['meta']['proration'] ?? null) === 'per_cutoff_equal')) {
            $computation['employee_share'] = round($computation['employee_share'] / 2, 2);
            $computation['employer_share'] = round($computation['employer_share'] / 2, 2);
            $computation['meta']['prorated_for_cutoff'] = true;
        }

        return $computation;
    }

    protected function computeBracket(PayrollDeductionConfig $config, array $rules, float $monthlySalary): array
    {
        $bracket = collect($rules['salary_brackets'] ?? [])
            ->first(function (array $row) use ($monthlySalary) {
                $min = (float) ($row['min'] ?? 0);
                $max = array_key_exists('max', $row) && $row['max'] !== null
                    ? (float) $row['max']
                    : null;

                return $monthlySalary >= $min && ($max === null || $monthlySalary <= $max);
            }) ?? [];

        return [
            'config_id' => $config->id,
            'code' => $config->code,
            'name' => $config->name,
            'category' => $config->category,
            'employee_share' => round((float) ($bracket['employee_share'] ?? 0), 2),
            'employer_share' => round((float) ($bracket['employer_share'] ?? 0), 2),
            'meta' => [
                'calculation_type' => $config->calculation_type,
                'monthly_salary' => round($monthlySalary, 2),
                'salary_credit' => $bracket['salary_credit'] ?? null,
                'matched_bracket' => $bracket,
                'rules_version' => $rules['meta']['version'] ?? null,
                'source' => $rules['meta']['source'] ?? null,
            ],
        ];
    }

    protected function computePercentage(PayrollDeductionConfig $config, array $rules, float $monthlySalary): array
    {
        $salaryFloor = (float) ($rules['salary_floor'] ?? 0);
        $salaryCeiling = (float) ($rules['salary_ceiling'] ?? $monthlySalary);
        $rate = (float) ($rules['rate'] ?? 0);
        $salaryBase = max(min($monthlySalary, $salaryCeiling), $salaryFloor);
        $total = round($salaryBase * $rate, 2);
        $employeeShare = round($total * (float) ($rules['employee_share_ratio'] ?? 0.5), 2);

        return [
            'config_id' => $config->id,
            'code' => $config->code,
            'name' => $config->name,
            'category' => $config->category,
            'employee_share' => $employeeShare,
            'employer_share' => round($total - $employeeShare, 2),
            'meta' => [
                'calculation_type' => $config->calculation_type,
                'monthly_salary' => round($monthlySalary, 2),
                'salary_base' => round($salaryBase, 2),
                'rate' => $rate,
                'rules_version' => $rules['meta']['version'] ?? null,
                'source' => $rules['meta']['source'] ?? null,
            ],
        ];
    }

    protected function computePercentageWithCap(PayrollDeductionConfig $config, array $rules, float $monthlySalary): array
    {
        $salaryBase = min($monthlySalary, (float) ($rules['salary_ceiling'] ?? $monthlySalary));
        $employeeRate = $monthlySalary <= (float) ($rules['salary_threshold'] ?? 0)
            ? (float) ($rules['low_employee_rate'] ?? 0)
            : (float) ($rules['high_employee_rate'] ?? 0);
        $employerRate = (float) ($rules['employer_rate'] ?? 0);

        return [
            'config_id' => $config->id,
            'code' => $config->code,
            'name' => $config->name,
            'category' => $config->category,
            'employee_share' => round($salaryBase * $employeeRate, 2),
            'employer_share' => round($salaryBase * $employerRate, 2),
            'meta' => [
                'calculation_type' => $config->calculation_type,
                'monthly_salary' => round($monthlySalary, 2),
                'salary_base' => round($salaryBase, 2),
                'employee_rate' => $employeeRate,
                'employer_rate' => $employerRate,
                'rules_version' => $rules['meta']['version'] ?? null,
                'source' => $rules['meta']['source'] ?? null,
            ],
        ];
    }

    protected function emptyResult(PayrollDeductionConfig $config, float $monthlySalary, array $rules): array
    {
        return [
            'config_id' => $config->id,
            'code' => $config->code,
            'name' => $config->name,
            'category' => $config->category,
            'employee_share' => 0.0,
            'employer_share' => 0.0,
            'meta' => [
                'calculation_type' => $config->calculation_type,
                'monthly_salary' => round($monthlySalary, 2),
                'rules_version' => $rules['meta']['version'] ?? null,
                'source' => $rules['meta']['source'] ?? null,
            ],
        ];
    }
}
