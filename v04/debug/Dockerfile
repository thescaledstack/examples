# A tiny Ubuntu "VPS" with systemd, to reproduce what you see over SSH when a Node service dies.
FROM ubuntu:24.04
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends systemd systemd-sysv iproute2 procps ca-certificates \
 && rm -rf /var/lib/apt/lists/*
COPY --from=node:24-slim /usr/local/bin/node /usr/local/bin/node
COPY app.mjs /opt/app/app.mjs
COPY app.service /etc/systemd/system/app.service
RUN systemctl enable app.service
STOPSIGNAL SIGRTMIN+3
CMD ["/sbin/init"]
