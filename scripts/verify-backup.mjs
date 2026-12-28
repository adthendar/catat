import { spawnSync } from "node:child_process";
const restore = `set -euo pipefail
mysqld --initialize-insecure --user=mysql --datadir=/var/lib/mysql
mysqld --user=mysql --skip-networking --daemonize --log-error=/tmp/restore.log
mysql -uroot -e "CREATE DATABASE recovery"
gzip -dc $(ls -1 /backups/catet-*.sql.gz | sort | tail -1) | mysql -uroot recovery
mysql -uroot recovery -e "SELECT COUNT(*) AS restored_events FROM Entry; SELECT COUNT(*) AS restored_spaces FROM Space"
mysqladmin -uroot shutdown`;
const r = spawnSync(
  "docker",
  [
    "--context",
    "kiri",
    "run",
    "--rm",
    "--network",
    "none",
    "--tmpfs",
    "/var/lib/mysql",
    "-v",
    "catet_backups:/backups:ro",
    "--entrypoint",
    "bash",
    "mysql:8.4",
    "-c",
    restore,
  ],
  { stdio: "inherit" },
);
process.exitCode = r.status ?? 1;
