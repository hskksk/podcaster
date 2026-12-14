FROM alpine:3.25

RUN apk add --no-cache bash curl ca-certificates ffmpeg

COPY run.sh /run.sh
RUN chmod +x /run.sh

ENTRYPOINT ["/run.sh"]
