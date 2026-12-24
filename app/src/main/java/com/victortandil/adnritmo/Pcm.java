package com.victortandil.adnritmo;

import android.content.Context;
import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.net.Uri;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;

/** Decodifica solo el pedazo pedido de una canción: sirve igual para un tema corto que para un enganchado de una hora. */
final class Pcm {
    int rate, channels; byte[] data;

    static Pcm read(Context c, Uri u, long fromMs, long durMs) throws IOException {
        MediaExtractor x = new MediaExtractor(); MediaCodec d = null;
        try {
            x.setDataSource(c, u, null); MediaFormat f = null;
            for (int i = 0; i < x.getTrackCount(); i++) { MediaFormat t = x.getTrackFormat(i); if (String.valueOf(t.getString(MediaFormat.KEY_MIME)).startsWith("audio/")) { x.selectTrack(i); f = t; break; } }
            if (f == null) throw new IOException("el archivo no tiene audio");
            d = MediaCodec.createDecoderByType(f.getString(MediaFormat.KEY_MIME)); d.configure(f, null, null, 0); d.start();
            long from = fromMs * 1000, to = from + durMs * 1000; x.seekTo(from, MediaExtractor.SEEK_TO_PREVIOUS_SYNC);
            Pcm r = new Pcm(); r.rate = f.getInteger(MediaFormat.KEY_SAMPLE_RATE); r.channels = f.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
            ByteArrayOutputStream out = new ByteArrayOutputStream(1 << 20); MediaCodec.BufferInfo b = new MediaCodec.BufferInfo(); boolean fed = false, done = false; long idle = System.currentTimeMillis();
            while (!done) {
                if (!fed) { int i = d.dequeueInputBuffer(5000); if (i >= 0) { ByteBuffer q = d.getInputBuffer(i); int n = q == null ? -1 : x.readSampleData(q, 0); if (n < 0 || x.getSampleTime() > to) { d.queueInputBuffer(i, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM); fed = true; } else { d.queueInputBuffer(i, 0, n, x.getSampleTime(), 0); x.advance(); } } }
                int o = d.dequeueOutputBuffer(b, 5000);
                if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) { MediaFormat g = d.getOutputFormat(); r.rate = g.getInteger(MediaFormat.KEY_SAMPLE_RATE); r.channels = g.getInteger(MediaFormat.KEY_CHANNEL_COUNT); }
                else if (o >= 0) {
                    idle = System.currentTimeMillis(); int frame = 2 * r.channels;
                    if (b.size > 0 && b.presentationTimeUs < to) {
                        long t0 = b.presentationTimeUs; int skip = t0 < from ? (int) Math.min(b.size, (from - t0) * r.rate / 1000000L * frame) : 0; long left = (to - Math.max(t0, from)) * r.rate / 1000000L * frame; int n = (int) Math.min(b.size - skip, left); n -= n % frame;
                        if (n > 0) { ByteBuffer q = d.getOutputBuffer(o); byte[] y = new byte[n]; q.position(b.offset + skip); q.get(y); out.write(y, 0, n); }
                    }
                    if ((b.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0 || b.presentationTimeUs >= to) done = true;
                    d.releaseOutputBuffer(o, false);
                } else if (System.currentTimeMillis() - idle > 8000) throw new IOException("no se pudo decodificar");
            }
            r.data = out.toByteArray(); if (r.data.length == 0) throw new IOException("sin sonido en esa parte"); return r;
        } finally { x.release(); if (d != null) try { d.stop(); d.release(); } catch (Exception ignored) { } }
    }
}
