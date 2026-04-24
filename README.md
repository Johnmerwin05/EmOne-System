pm2 start queue.config.cjs

This starts both Redis workers:
- `laravel-queue-dtr` for DTR calculation/recalculation jobs
- `laravel-queue-payroll` for payroll processing jobs
