# Snapmaker's own file service for the U1, without a printer. It receives, stores and reads print files.
FROM python:3.11-slim-bookworm
RUN apt-get update -qq && apt-get install -y -qq --no-install-recommends git ca-certificates gcc libc6-dev libsodium23 > /dev/null
ARG SERVICE_COMMIT=5c6acec791005d9d845537ae736d7e688fb51224
RUN git clone -q https://github.com/Snapmaker/u1-moonraker.git /service \
 && git -C /service checkout -q ${SERVICE_COMMIT}
RUN pip install -q --no-cache-dir --root-user-action=ignore tornado==6.4.1 pyserial==3.4 pyserial-asyncio==0.6 pillow==10.3.0 \
      streaming-form-data==1.15.0 distro==1.9.0 inotify-simple==1.3.5 libnacl==2.1.0 paho-mqtt==1.6.1 zeroconf==0.131.0 \
      preprocess-cancellation==0.2.1 jinja2==3.1.4 dbus-next==0.2.3 apprise==1.8.0 ldap3==2.9.1 python-periphery==2.4.1 importlib_metadata==8.2.0 httpx
# Snapmaker's settings, minus the parts that talk to its cloud, its message broker and the printer's screen.
RUN mkdir -p /printer/config/snapmaker /printer/gcodes /printer/logs \
 && awk '/^\[/{keep = $0 !~ /snapmakercloud|exception_manager|client_manager|repeater|mqtt|zeroconf/} keep' /service/lava/moonraker.conf > /printer/config/moonraker.conf
WORKDIR /service
EXPOSE 7125
CMD ["python3", "-m", "moonraker", "-d", "/printer", "-c", "/printer/config/moonraker.conf"]
