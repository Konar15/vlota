# VLOTA Badge (mod Fabric 1.21.4)
Mod sam pobiera nick/UUID z sesji Minecrafta, co 60 s zgłasza serwerowi, że jesteś w grze, i pyta go, którzy widoczni gracze też mają mod. Takim graczom rysuje pomarańczowe **V** przy nicku (nad głową i na liście graczy). Działa niezależnie od launchera.

1. W `src/main/java/pl/vlota/badge/VlotaBadge.java` ustaw `DEFAULT_API` na publiczny adres serwera (`node server/vlota-api.js`).
2. Build (JDK 21 + Gradle 8.12+): `cd mod/vlota-badge && gradle build`
3. Jar z `build/libs/` (`vlota-badge-mc1.21.4-1.0.0.jar`) wrzuć znajomym do folderu `mods` albo do `assets/mod/` launchera (dokłada go sam do profili Fabric/Quilt 1.21.4).
