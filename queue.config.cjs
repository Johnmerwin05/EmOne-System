module.exports = {
    apps: [
        {
            name: "laravel-queue-dtr",
            script: "php",
            args: "artisan queue:work redis --queue=dtr,default --sleep=1 --tries=3 --timeout=3600",
            autorestart: true,
            watch: false,
            max_memory_restart: "512M",
            restart_delay: 3000,
        },
        {
            name: "laravel-queue-payroll",
            script: "php",
            args: "artisan queue:work redis --queue=payroll --sleep=1 --tries=3 --timeout=3600",
            autorestart: true,
            watch: false,
            max_memory_restart: "512M",
            restart_delay: 3000,
        },
    ],
};
