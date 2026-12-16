# docker build -f server/Dockerfile -t foi360 .     (from the folder that holds "app" and "server")
# docker run -p 8080:8080 foi360
# Without internet, pull the base image on a connected computer and move it with "docker save" and "docker load".
FROM nginxinc/nginx-unprivileged:stable-alpine
COPY server/nginx.conf /etc/nginx/conf.d/default.conf
COPY app /usr/share/nginx/html
EXPOSE 8080
