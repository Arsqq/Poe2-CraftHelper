$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$dir='.cache'
New-Item -ItemType Directory -Force $dir | Out-Null
$classes='Amulets Belts Body_Armours_dex Body_Armours_dex_int Body_Armours_int Body_Armours_str Body_Armours_str_dex Body_Armours_str_dex_int Body_Armours_str_int Boots_dex Boots_dex_int Boots_int Boots_str Boots_str_dex Boots_str_int Bows Bucklers Claws Crest_Shields Crossbows Daggers Flails Foci Gloves_dex Gloves_dex_int Gloves_int Gloves_str Gloves_str_dex Gloves_str_int Helmets_dex Helmets_dex_int Helmets_int Helmets_str Helmets_str_dex Helmets_str_int One_Hand_Axes One_Hand_Maces One_Hand_Swords Quarterstaves Quivers Rings Sceptres Spears Staves Talismans Targes Tower_Shields Traps Two_Hand_Axes Two_Hand_Maces Two_Hand_Swords Wands'
foreach($key in $classes.Split(' ')) {
    foreach($lang in 'us','ru'){
        Start-Sleep -Milliseconds 1000
        Invoke-WebRequest "https://poe2db.tw/$lang/$key" -OutFile "$dir/p2$lang$key.html" -UseBasicParsing
    }
}
Invoke-WebRequest 'https://raw.githubusercontent.com/Kvan7/Exiled-Exchange-2/master/dataParser/output/en/stats.ndjson' -OutFile "$dir/p2stats.ndjson" -UseBasicParsing
$agent='Poe2CraftHelper/0.3.1-alpha.6 (+https://github.com/Arsqq/Poe2-CraftHelper/issues)'
$api='https://poe.ninja/poe2/api/economy'
Invoke-WebRequest "$api/leagues" -OutFile "$dir/ninjaleagues.json" -UserAgent $agent -UseBasicParsing
$league=[Uri]::EscapeDataString((Get-Content "$dir/ninjaleagues.json" -Encoding UTF8 -Raw | ConvertFrom-Json)[0].id)
foreach($key in 'Stackable_Currency','Omens','Augment','Incubators'){
    foreach($lang in 'us','ru'){
        $file = if($lang -eq 'us' -and $key -in 'Stackable_Currency','Omens'){$key}else{"$lang$key"}
        Start-Sleep -Milliseconds 1000
        Invoke-WebRequest "https://poe2db.tw/$lang/$key" -OutFile "$dir/$file.html" -UseBasicParsing
    }
}
foreach($type in 'Currency','Essences','Ritual','Abyss','Breach','Delirium','Expedition','Verisium','Runes','SoulCores','Idols'){
    Invoke-WebRequest "$api/exchange/current/overview?league=$league&type=$type" -OutFile "$dir/$type.json" -UserAgent $agent -UseBasicParsing
}
node tools/data.cjs
if($LASTEXITCODE){throw 'Data processing failed'}
node tools/catalog.cjs
if($LASTEXITCODE){throw 'Catalog failed'}
$art=node -e "require('./web/GAME');console.log(JSON.stringify([...new Set([...Object.values(GAME.baseArt),...Object.values(GAME.items).map(x=>x.img)])]))" | ConvertFrom-Json
foreach($img in $art){
    if($img -notmatch '^[\w/.-]+$' -or $img.Contains('..')){throw 'Invalid image path'}
    $file="web/art/$img.webp"
    if(!(Test-Path -LiteralPath $file)){
        New-Item -ItemType Directory -Force (Split-Path $file -Parent) | Out-Null
        Invoke-WebRequest "https://cdn.poe2db.tw/image/Art/2DItems/$img.webp" -OutFile $file -UseBasicParsing
        Start-Sleep -Milliseconds 500
    }
}
