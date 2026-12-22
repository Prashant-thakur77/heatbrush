# Snapmaker's own U1 firmware, run in Klipper's batch mode. No printer needed.
FROM debian:bookworm-slim
RUN apt-get update -qq && apt-get install -y -qq --no-install-recommends \
      git ca-certificates make gcc libc6-dev libffi-dev \
      gcc-arm-none-eabi binutils-arm-none-eabi libnewlib-arm-none-eabi \
      python3 python3-cffi python3-greenlet python3-jinja2 python3-serial python3-numpy python3-scipy python3-paho-mqtt \
      > /dev/null
ARG FIRMWARE_COMMIT=ec74215
RUN git clone -q https://github.com/Snapmaker/u1-klipper.git /firmware \
 && git -C /firmware checkout -q ${FIRMWARE_COMMIT}
WORKDIR /firmware
# The message dictionaries describe each control board, so they come from Snapmaker's board settings.
RUN mkdir /boards && set -e; for board in at32f403a at32f415; do \
      make -s distclean > /dev/null 2>&1 || true; \
      cp lava/${board}_config .config; make -s olddefconfig > /dev/null; \
      make -j"$(nproc)" > /tmp/${board}.log 2>&1 || test -s out/klipper.dict; \
      cp out/klipper.dict /boards/${board}.dict; \
    done
RUN cd klippy/chelper && gcc -O2 -shared -fPIC -o c_helper.so *.c
COPY run.py overrides.cfg /check/
ENTRYPOINT ["python3", "/check/run.py"]
