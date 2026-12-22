# Snapmaker Orca without a screen, to slice test parts with its own U1 profiles.
FROM ubuntu:24.04
RUN apt-get update -qq && apt-get install -y -qq --no-install-recommends \
      ca-certificates curl xvfb libgl1 libegl1 libgtk-3-0t64 libwebkit2gtk-4.1-0 \
      libgstreamer1.0-0 libgstreamer-plugins-base1.0-0 libsecret-1-0 libosmesa6 libdbus-1-3 libglu1-mesa locales libsm6 \
      > /dev/null
ARG ORCA_FILE=v2.4.3/Snapmaker_Orca_Linux_ubuntu_V2.4.3_x86_64.AppImage
RUN curl -fsSL -o /tmp/orca "https://github.com/Snapmaker/OrcaSlicer/releases/download/${ORCA_FILE}" \
 && chmod +x /tmp/orca && cd /opt && /tmp/orca --appimage-extract > /dev/null && rm /tmp/orca
COPY slice.sh /slice.sh
