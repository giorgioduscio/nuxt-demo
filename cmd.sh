echo "[1/3] AVVIO"
docker compose up -d
sleep 5
docker compose exec nuxt-vue-app sh -c "npm run db:generate"
docker compose exec nuxt-vue-app sh -c "npm run db:migrate"

echo "[2/3] PROMPT (http://localhost:3000)"
docker compose exec nuxt-vue-app sh

echo "[3/3] STOP"
docker compose stop