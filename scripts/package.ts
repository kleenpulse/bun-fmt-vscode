// Packs dist/ into a .vsix by hand, so no vsce (and no npm package) is needed.
// A .vsix is a zip: [Content_Types].xml, extension.vsixmanifest, extension/*.
import { $ } from "bun";
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const pkg = await Bun.file(join(root, "package.json")).json();
const stage = join(root, "build", "stage");
const out = join(root, "build", `${pkg.name}-${pkg.version}.vsix`);

rmSync(join(root, "build"), { recursive: true, force: true });
mkdirSync(join(stage, "extension", "dist"), { recursive: true });

const { scripts: _scripts, devDependencies: _devDependencies, ...manifest } = pkg;
writeFileSync(join(stage, "extension", "package.json"), JSON.stringify(manifest, null, 2));
cpSync(join(root, "dist", "extension.js"), join(stage, "extension", "dist", "extension.js"));
cpSync(join(root, "README.md"), join(stage, "extension", "README.md"));
cpSync(join(root, "LICENSE"), join(stage, "extension", "LICENSE.txt"));

writeFileSync(
  join(stage, "[Content_Types].xml"),
  `<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension=".json" ContentType="application/json"/>
  <Default Extension=".js" ContentType="application/javascript"/>
  <Default Extension=".md" ContentType="text/markdown"/>
  <Default Extension=".txt" ContentType="text/plain"/>
  <Default Extension=".vsixmanifest" ContentType="text/xml"/>
</Types>
`,
);

writeFileSync(
  join(stage, "extension.vsixmanifest"),
  `<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011" xmlns:d="http://schemas.microsoft.com/developer/vsx-schema-design/2011">
  <Metadata>
    <Identity Language="en-US" Id="${pkg.name}" Version="${pkg.version}" Publisher="${pkg.publisher}"/>
    <DisplayName>${pkg.displayName}</DisplayName>
    <Description xml:space="preserve">${pkg.description}</Description>
    <Tags>${pkg.keywords.join(",")}</Tags>
    <Categories>${pkg.categories.join(",")}</Categories>
    <License>extension/LICENSE.txt</License>
    <Properties>
      <Property Id="Microsoft.VisualStudio.Code.Engine" Value="${pkg.engines.vscode}"/>
      <Property Id="Microsoft.VisualStudio.Code.ExtensionKind" Value="workspace"/>
      <Property Id="Microsoft.VisualStudio.Services.Links.Source" Value="${pkg.repository.url}"/>
      <Property Id="Microsoft.VisualStudio.Services.Links.Support" Value="${pkg.bugs.url}"/>
    </Properties>
  </Metadata>
  <Installation>
    <InstallationTarget Id="Microsoft.VisualStudio.Code"/>
  </Installation>
  <Dependencies/>
  <Assets>
    <Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true"/>
    <Asset Type="Microsoft.VisualStudio.Services.Content.Details" Path="extension/README.md" Addressable="true"/>
    <Asset Type="Microsoft.VisualStudio.Services.Content.License" Path="extension/LICENSE.txt" Addressable="true"/>
  </Assets>
</PackageManifest>
`,
);

// Windows ships bsdtar, which writes a zip when the name ends in .zip.
const zip = join(root, "build", "out.zip");
await $`tar -a -c -f ${zip} -C ${stage} [Content_Types].xml extension.vsixmanifest extension`;
await $`mv ${zip} ${out}`;
console.log(out);
