# Guía de Configuración del VPS (1 GB RAM) y Despliegue Automático

Esta guía explica cómo preparar el VPS **una sola vez** para que cada `push` o merge a `develop` o `main` valide, compile en GitHub Actions y despliegue automáticamente el backend (y el futuro `frontend/`) por SSH.

> **Importante:** Como el VPS tiene **1 GB de RAM**, toda la compilación (`npm test`, `tsc`, build del frontend) ocurre en **GitHub Actions**. Al VPS solo se envían los archivos compilados (`dist/` y `frontend/dist/`).

---

## 1. Crear 2 GB de Swap (protección contra falta de memoria)

Conéctate al VPS por SSH y ejecuta:

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
free -h
```

---

## 2. Instalar Node.js 22 LTS, PM2, Nginx y rsync

```bash
sudo apt update
sudo apt install -y curl nginx rsync

# Node.js 22 LTS (NodeSource)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

# PM2 para mantener el backend corriendo 24/7
sudo npm install -g pm2
pm2 startup
```

*(Ejecuta el comando que te imprima `pm2 startup` para que PM2 arranque automáticamente al reiniciar el VPS).*

---

## 3. Crear directorios y archivo `.env` real

```bash
sudo mkdir -p /var/www/arena-war-bots/frontend/dist
sudo chown -R "$USER":"$USER" /var/www/arena-war-bots
```

Mientras todavía no exista el frontend en el repo, puedes crear una página temporal opcional:

```bash
echo '<h1>WAR-BOTS Arena M4</h1><p>API disponible en <a href="/api/v1/arena">/api/v1/arena</a></p>' > /var/www/arena-war-bots/frontend/dist/index.html
```

Crea el archivo `.env` real en el servidor (nunca se sube a GitHub ni lo borra el deploy):

```bash
nano /var/www/arena-war-bots/.env
```

Ejemplo de contenido:

```env
PORT=3004
NODE_ENV=production
MONGODB_URI=mongodb+srv://<usuario>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority
MONGODB_DB_NAME=arena_combate_db
M3_BASE_URL=http://localhost:3003
CORS_ORIGIN=*
```

> **MongoDB Atlas:** Agrega la **IP pública del VPS** en *Network Access* dentro de Atlas para permitir la conexión.

---

## 4. Configurar Nginx (Frontend + Proxy inverso al Backend)

Copia la plantilla `deploy/nginx.conf` de este repositorio hacia `/etc/nginx/sites-available/arena-war-bots`:

```bash
sudo nano /etc/nginx/sites-available/arena-war-bots
# Pega aquí el contenido de deploy/nginx.conf
```

Activa el sitio, desactiva el `default`, valida y recarga Nginx:

```bash
sudo ln -sf /etc/nginx/sites-available/arena-war-bots /etc/nginx/sites-enabled/arena-war-bots
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

Si usas firewall (`ufw`), abre HTTP y SSH:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

---

## 5. Generar llave SSH dedicada para GitHub Actions

En el VPS (con el mismo usuario que será dueño de `/var/www/arena-war-bots`):

```bash
ssh-keygen -t ed25519 -C "github-actions-deploy" -f ~/.ssh/github_actions_deploy -N ""
cat ~/.ssh/github_actions_deploy.pub >> ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys
cat ~/.ssh/github_actions_deploy
```

Copia el contenido completo de la **llave privada** (`-----BEGIN OPENSSH PRIVATE KEY-----` ... `-----END OPENSSH PRIVATE KEY-----`).

---

## 6. Configurar secretos en GitHub

En el repositorio de GitHub ve a: **Settings → Secrets and variables → Actions → New repository secret**

| Secreto | Obligatorio | Valor |
| :--- | :--- | :--- |
| `VPS_HOST` | Sí | IP pública de tu VPS |
| `VPS_USER` | Sí | Usuario SSH del VPS (ej. `ubuntu` o `deploy`) |
| `VPS_SSH_KEY` | Sí | Llave privada SSH generada en el paso 5 |
| `VPS_PORT` | No | Puerto SSH (por defecto `22`) |
| `VPS_APP_DIR` | No | Ruta en el VPS (por defecto `/var/www/arena-war-bots`) |

> Mientras `VPS_HOST` no esté configurado, el workflow ejecutará normalmente los checks de CI y omitirá el paso de despliegue con una advertencia para no bloquear tus Pull Requests.

---

## 7. Verificar el despliegue

Tras hacer merge/push a `develop` o `main` (o ejecutar manualmente *CI/CD - Deploy VPS* en la pestaña *Actions*):

- `http://<IP_VPS>/health` → estado del backend y conexión a MongoDB.
- `http://<IP_VPS>/api/v1/arena` → información base del Módulo 4.
- `http://<IP_VPS>/` → frontend estático (o página temporal).

### HTTPS futuro (cuando tengan un dominio)
Cuando apunten un dominio al VPS, actualicen `server_name` en `/etc/nginx/sites-available/arena-war-bots` y ejecuten:

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d tu-dominio.com
```
