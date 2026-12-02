# Temporary AWS HTTPS preview

This setup runs the full Compose stack on one Amazon Lightsail Linux instance. Caddy terminates HTTPS and proxies to the frontend and the three APIs. MongoDB, Redis, RabbitMQ, and the application ports stay private to the VM/Compose network; only ports 80 and 443 are public.

## Cost and lifetime

The recommended Lightsail bundle is Linux/Unix with 2 vCPUs, 8 GB RAM, 160 GB SSD, public IPv4, and a 5 TB transfer allowance. AWS currently lists this plan at about **$44/month**. The AWS account used for this deployment has $100 in credits and is on a Free plan; it must not be upgraded. At this plan price, those credits cover about two months. AWS says Free-plan access ends when credits or the Free-plan period ends. Do not create snapshots or other billable resources for this preview. Monitor the AWS credit balance, and remove the instance before credits are exhausted if you do not want the preview to end with the account plan.

The public IPv4 is bundled with the Lightsail plan when attached. An additional/idle address, snapshots, transfer beyond the allowance, or other AWS resources can add cost. Keep this deployment limited to the single instance and its attached static IP.

## Create the instance

1. In Lightsail, choose **Sydney (`ap-southeast-2`)**, Linux/Unix, and Ubuntu 24.04 LTS.
2. Select the 8 GB, 2 vCPU plan. Name it `thereadingretreat-preview`.
3. Paste `bootstrap-ubuntu.sh` into the instance user-data field. It installs Docker Compose and clones the public repository into `/opt/thereadingretreat`; it contains no application credentials.
4. Create the instance, then attach one Lightsail static IPv4 address. Do not allocate extra addresses or snapshots.
5. In the Lightsail networking firewall, allow inbound TCP 80 and 443. Keep application, database, Redis, and RabbitMQ ports closed to the internet. Use the Lightsail browser SSH connection for administration; do not enable password SSH.
6. Wait for the instance initialization to finish, then connect with the browser SSH button and run commands from `/opt/thereadingretreat`.

## Configure the temporary HTTPS hostname

A custom domain was not provided, so this preview uses the public `nip.io` wildcard DNS service. For a static IP such as `198.51.100.25`, set `APP_DOMAIN=198.51.100.25.nip.io`. Copy `stack.env.example` to the ignored local file `deploy/aws/stack.env`, replace the example IP in all six settings, and keep these values aligned:

- App: `https://retreat.<APP_DOMAIN>`
- User API: `https://user.<APP_DOMAIN>`
- Author API: `https://author.<APP_DOMAIN>`
- Blog API: `https://blog.<APP_DOMAIN>`
- `CORS_ORIGIN`: the app URL above

Caddy requests and renews TLS certificates automatically. The static IP must remain attached for these names to keep resolving. In the Clerk development instance, allow the exact app origin `https://retreat.<APP_DOMAIN>` if the sign-in flow requests an origin allowlist. This is a development preview, not a production Clerk deployment.

## Add runtime credentials and start

Copy the local, ignored `frontend/.env.local` and `services/{user,author,blog}/.env` files to the same paths on the instance over a secure administrative channel. Never place them in Git, user data, or the public image build context. Keep the Clerk development keys for this preview. The service environment files include the existing Neon, Cloudinary, Gemini, Clerk, and JWT key material; Compose supplies the internal MongoDB/Redis/RabbitMQ addresses.

From `/opt/thereadingretreat`, start the services:

```bash
docker compose \
  --env-file frontend/.env.local \
  --env-file deploy/aws/stack.env \
  -f docker-compose.yml \
  -f docker-compose.aws.yml \
  up --build -d
```

Verify `docker compose ... ps`, then open `https://retreat.<APP_DOMAIN>`. Health endpoints are available at `https://user.<APP_DOMAIN>/health/ready`, `https://author.<APP_DOMAIN>/health/ready`, and `https://blog.<APP_DOMAIN>/health/ready`.

## Maintenance

- `docker compose ... logs -f` views service logs.
- `docker compose ... pull` updates the Caddy image; pull the project with `git pull` before rebuilding application services.
- `docker compose ... down` stops containers and preserves local data volumes.
- Do not run `down -v` unless you intend to delete the local MongoDB, Redis, RabbitMQ, and Caddy data volumes.
- The Neon Postgres database remains hosted outside AWS. The local MongoDB data volume exists only on this instance; back it up before replacing or deleting the instance.
- This temporary setup has one VM and no high availability. The URL depends on the attached static IP and `nip.io` DNS.
