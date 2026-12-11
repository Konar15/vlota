package pl.vlota.badge;

import com.google.gson.JsonElement;
import com.google.gson.JsonParser;
import net.fabricmc.api.ClientModInitializer;
import net.minecraft.client.MinecraftClient;
import net.minecraft.text.Style;
import net.minecraft.text.Text;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/** Pyta serwer VLOTA, którzy widoczni gracze używają launchera, i dokleja im "V" przed nickiem. */
public class VlotaBadge implements ClientModInitializer {
    /** Adres serwera odznak - ZMIEŃ RAZ przed buildem na publiczny adres swojego serwera (server/vlota-api.js). */
    private static final String DEFAULT_API = "https://TWOJ-SERWER.example.com";
    private static final String API = System.getProperty("vlota.api", DEFAULT_API).replaceAll("/+$", "");
    private static final Map<String, Long> checked = new ConcurrentHashMap<>();
    private static final Set<String> positive = ConcurrentHashMap.newKeySet();
    private static final Set<String> pending = ConcurrentHashMap.newKeySet();
    private static final HttpClient HTTP = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    @Override
    public void onInitializeClient() {
        if (API.isEmpty() || API.contains("example.com")) return;
        Thread t = new Thread(() -> {
            long lastPing = 0;
            while (true) {
                try {
                    Thread.sleep(2000);
                    long now = System.currentTimeMillis();
                    if (now - lastPing > 60_000) { lastPing = now; ping(); }
                    flush();
                } catch (InterruptedException e) { return; } catch (Exception ignored) { }
            }
        }, "vlota-badge");
        t.setDaemon(true);
        t.start();
    }

    public static boolean has(UUID id) {
        if (API.isEmpty() || API.contains("example.com") || id == null) return false;
        String key = id.toString().replace("-", "");
        long now = System.currentTimeMillis();
        Long last = checked.get(key);
        if (last == null || now - last > 120_000) { checked.put(key, now); pending.add(key); }
        return positive.contains(key);
    }

    public static Text withBadge(Text original) {
        Text v = Text.literal("V ").setStyle(Style.EMPTY.withColor(0xFF5A1F).withBold(true));
        return Text.empty().append(v).append(original);
    }

    /** Zgłasza serwerowi, że ten gracz (z sesji Minecrafta) jest teraz w grze - tylko gdy ma załadowany świat. */
    private static void ping() throws Exception {
        MinecraftClient mc = MinecraftClient.getInstance();
        if (mc == null || mc.world == null) return;
        UUID me = mc.getSession().getUuidOrNull();
        if (me == null) return;
        String id = me.toString().replace("-", "");
        positive.add(id);
        HttpRequest req = HttpRequest.newBuilder(URI.create(API + "/v1/ping")).timeout(Duration.ofSeconds(5))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"uuid\":\"" + id + "\"}")).build();
        HTTP.send(req, HttpResponse.BodyHandlers.discarding());
    }

    private static void flush() throws Exception {
        List<String> batch = new ArrayList<>();
        for (Iterator<String> it = pending.iterator(); it.hasNext() && batch.size() < 64; ) { batch.add(it.next()); it.remove(); }
        if (batch.isEmpty()) return;
        HttpRequest req = HttpRequest.newBuilder(URI.create(API + "/v1/users?ids=" + String.join(",", batch))).timeout(Duration.ofSeconds(5)).GET().build();
        HttpResponse<String> res = HTTP.send(req, HttpResponse.BodyHandlers.ofString());
        if (res.statusCode() != 200) return;
        Set<String> found = new HashSet<>();
        for (JsonElement e : JsonParser.parseString(res.body()).getAsJsonObject().getAsJsonArray("users")) found.add(e.getAsString());
        for (String k : batch) { if (found.contains(k)) positive.add(k); else positive.remove(k); }
    }
}
