# GRAZU-AI Frontend

Aplikasi React, TypeScript, dan Vite. Backend Go berada di direktori saudara `../grazuai-backend`; layanan infrastruktur berada di `../grazuai-infra`.

```sh
cd /home/ubuntu/workdir/Hackathon/grazuai-frontend
npm install
npm run dev
npm run build
```

Frontend container memakai port 3000 dan meneruskan `/api/v1/*` ke container API pada port 8081. Konfigurasi URL API publik tetap melalui `VITE_GRAZU_API_URL`; kredensial dan `.env` backend tidak boleh masuk ke bundle frontend. Lihat `../grazuai-infra/docker-compose.yml` untuk deployment container.
