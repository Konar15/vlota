// Wstawia ikonę VLOTA do VLOTA.exe (czysty JS – działa też bez Windows/wine).
const fs = require('fs'), path = require('path');
exports.default = async function (ctx) {
  if (ctx.electronPlatformName !== 'win32') return;
  const ResEdit = await import('resedit');
  const exePath = path.join(ctx.appOutDir, ctx.packager.appInfo.productFilename + '.exe');
  const ver = ctx.packager.appInfo.version;
  const exe = ResEdit.NtExecutable.from(fs.readFileSync(exePath));
  const res = ResEdit.NtExecutableResource.from(exe);
  const ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(__dirname, 'icon.ico')));
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(
    res.entries, 1, 1033, ico.icons.map(i => i.data));
  const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0];
  if (vi) {
    const parts = ver.split('.').map(n => parseInt(n) || 0); while (parts.length < 3) parts.push(0);
    vi.setFileVersion(parts[0], parts[1], parts[2], 0, 1033);
    vi.setProductVersion(parts[0], parts[1], parts[2], 0, 1033);
    vi.setStringValues({ lang: 1033, codepage: 1200 }, {
      ProductName: 'VLOTA', FileDescription: 'VLOTA – launcher Minecrafta', CompanyName: 'VLOTA',
      LegalCopyright: 'VLOTA', OriginalFilename: 'VLOTA.exe', InternalName: 'VLOTA'
    });
    vi.outputToResourceEntries(res.entries);
  }
  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
  console.log('  • ikona VLOTA wstawiona do', path.basename(exePath));
};
