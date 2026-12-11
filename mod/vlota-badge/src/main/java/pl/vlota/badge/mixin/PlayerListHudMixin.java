package pl.vlota.badge.mixin;

import net.minecraft.client.gui.hud.PlayerListHud;
import net.minecraft.client.network.PlayerListEntry;
import net.minecraft.text.Text;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;
import pl.vlota.badge.VlotaBadge;

@Mixin(PlayerListHud.class)
public abstract class PlayerListHudMixin {
    @Inject(method = "getPlayerName", at = @At("RETURN"), cancellable = true, require = 0)
    private void vlota$badge(PlayerListEntry entry, CallbackInfoReturnable<Text> cir) {
        if (VlotaBadge.has(entry.getProfile().getId())) cir.setReturnValue(VlotaBadge.withBadge(cir.getReturnValue()));
    }
}
