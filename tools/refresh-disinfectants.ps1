param(
    [string]$SourceDirectory,
    [string]$AsOf = (Get-Date -Format 'yyyy-MM-dd')
)

$ErrorActionPreference = 'Stop'
$base = 'https://www.epa.gov/pesticide-registration/'
$sources = [ordered]@{
    P = @('Candida auris', 'epas-registered-antimicrobial-products-effective-against-candida-auris-list')
    K = @('C. difficile spores', 'epas-registered-antimicrobial-products-effective-against-clostridioides')
    G = @('Norovirus', 'epas-registered-antimicrobial-products-effective-against-norovirus-feline')
    H = @('MRSA and VRE', 'epas-registered-antimicrobial-products-effective-against-methicillin')
    N = @('SARS-CoV-2', 'list-n-tool-covid-19-disinfectants')
    S = @('HIV, hepatitis B and hepatitis C', 'epas-registered-antimicrobial-products-effective-against-bloodborne')
    B = @('Tuberculosis (TB)', 'epas-registered-antimicrobial-products-effective-against-mycobacterium')
    Q = @('Emerging viral pathogens', 'disinfectants-emerging-viral-pathogens-evps-list-q')
    L = @('Ebola virus', 'epas-registered-antimicrobial-products-effective-against-ebola-virus-list-l')
    M = @('Avian influenza', 'epas-registered-antimicrobial-products-effective-against-avian-influenza')
}

function Read-EpaSource($Url, $File) {
    if ($SourceDirectory) { return [IO.File]::ReadAllText((Join-Path $SourceDirectory $File)) }
    return (Invoke-WebRequest -Uri $Url -TimeoutSec 45).Content
}

function Read-Cell($Html) {
    $spaced = $Html -replace '(?i)<br\s*/?>', '; ' -replace '<[^>]+>', ''
    return ([Net.WebUtility]::HtmlDecode($spaced) -replace '\s+', ' ').Trim(' ', ';')
}

function Read-ProductTable($Html, $Id) {
    $table = @([regex]::Matches($Html, '(?is)<table\b[^>]*>(.*?)</table>') |
        Where-Object { $_.Groups[1].Value -match '(?i)Registration Number' -and $_.Groups[1].Value -match '(?i)Active Ingredient' -and
            $_.Groups[1].Value -match '(?i)<td\b[^>]*>\s*\d{1,6}-\d{1,5}\s*</td>' })
    if ($table.Count -ne 1) { throw "List $Id has an unexpected product table." }
    $rows = @([regex]::Matches($table[0].Groups[1].Value, '(?is)<tr\b[^>]*>(.*?)</tr>') | ForEach-Object {
        $cells = @([regex]::Matches($_.Groups[1].Value, '(?is)<t[dh]\b[^>]*>(.*?)</t[dh]>') | ForEach-Object {
            Read-Cell $_.Groups[1].Value
        })
        ,$cells
    })
    if ($rows.Count -le 1) { throw "List $Id has no products." }
    return ,$rows
}

function New-Product($Id, $Definition, $Row, $Headers) {
    $timeNames = switch ($Id) {
        H { 'MRSA'; 'VRE' }
        S { 'HIV'; 'Hepatitis B'; 'Hepatitis C' }
        default { $Definition }
    }
    $timeColumns = @(for ($i = 0; $i -lt $Headers.Count; $i++) {
        if ($Headers[$i] -match '(?i)contact time') { $i }
    })
    if ($Row.Count -ne $Headers.Count -or $timeColumns.Count -ne @($timeNames).Count) {
        throw "List $Id has mismatched contact time or product columns."
    }
    if ($Id -eq 'H' -and ($Headers[$timeColumns[0]] -notmatch 'MRSA' -or $Headers[$timeColumns[1]] -notmatch 'VRE')) { throw 'List H changed its claim columns.' }
    if ($Id -eq 'S' -and (($Headers[$timeColumns] -join '|') -notmatch '^HIV .*\|Hep B .*\|Hep C ')) { throw 'List S changed its claim columns.' }
    $registration = $Row[0] -replace '[‐‑‒–—−]', '-'
    if ($registration -notmatch '^\d{1,6}-\d{1,5}$' -or -not $Row[2]) { throw "List $Id contains an invalid registration or name: '$registration' / '$($Row[2])'." }
    $registration = ($registration.Split('-') | ForEach-Object { ([int]$_).ToString() }) -join '-'
    $formIndex = $timeColumns[-1] + 1
    $sitesIndex = if ($Id -eq 'Q') { 11 } else { $formIndex + 2 }
    if ($Headers[$formIndex] -notmatch '^Formulation Type' -or $Headers[$formIndex + 1] -notmatch '^Surface Type' -or
        ($Id -ne 'Q' -and $Headers[$sitesIndex] -notmatch '^Use Sites?')) { throw "List $Id changed its formulation, surface, or use-site column." }

    $product = [ordered]@{
        registration = $registration
        name = $Row[2]
        company = $Row[3]
        ingredient = $Row[1]
        form = $Row[$formIndex]
        surfaces = $Row[$formIndex + 1]
        sites = $Row[$sitesIndex]
        times = @(for ($i = 0; $i -lt $timeColumns.Count; $i++) {
            [ordered]@{ name = @($timeNames)[$i]; value = $Row[$timeColumns[$i]] }
        })
    }
    if ($Id -eq 'N') {
        $product.directions = $Row[4]
        $product.basis = $Row[9]
    }
    if ($Id -eq 'Q') {
        if (($Headers[7..10] -join '|') -notmatch '^For use on Tier 1.*\|For use on Tier 2.*\|For use on Tier 3.*\|Follow directions') {
            throw 'List Q changed its tier or directions columns.'
        }
        $product.tiers = @($Row[7..9])
        $product.directions = $Row[10]
    }
    return $product
}

$lists = @(foreach ($id in $sources.Keys) {
    $name, $slug = $sources[$id]
    $url = $base + $slug
    $html = Read-EpaSource $url "$id.html"
    $updated = [regex]::Match($html, 'Last updated on ([^<]+)').Groups[1].Value.Trim()
    if ($id -eq 'N') {
        $jsonPath = [regex]::Match($html, '/system/files/other-files/\d{4}-\d{2}/list-n\.json').Value
        if (-not $jsonPath) { throw 'EPA List N JSON location has changed.' }
        $n = Read-EpaSource ('https://www.epa.gov' + $jsonPath) 'N.json' | ConvertFrom-Json
        $headers = @('EPA Registration Number','Active Ingredient','Product Name','Company','Virus','Contact Time','Formulation Type','Surface Type','Use Site','Basis')
        $rows = @($n | ForEach-Object {
            ,@($_.reg_no, $_.active_ingredients, $_.product_name, $_.company, $_.virus, $_.contact_time_min, $_.formulation, $_.surface_type, $_.use_site, $_.list_n_reason | ForEach-Object { Read-Cell ([string]$_) })
        })
    } else {
        $table = Read-ProductTable $html $id
        $headers = $table[0]
        $rows = $table[1..($table.Count - 1)]
    }
    if ($headers[0] -notmatch 'Registration Number' -or $headers[1] -notmatch 'Active Ingredient' -or $headers[2] -notmatch 'Product.*Name' -or
        $headers[3] -ne 'Company' -or $rows.Count -lt 10) { throw "List $id extract has an unexpected schema or row count." }
    $products = @($rows | ForEach-Object { New-Product $id $name $_ $headers })
    Write-Host "List $id has $($products.Count) product records."
    [ordered]@{ id = $id; name = $name; source = $url; updated = $updated; products = $products }
})

$listJson = @(foreach ($list in $lists) {
    $summary = [ordered]@{ id = $list.id; name = $list.name; source = $list.source; updated = $list.updated } | ConvertTo-Json -Compress
    $products = @($list.products | ForEach-Object { $_ | ConvertTo-Json -Depth 5 -Compress })
    $summary.TrimEnd('}') + ',"products":[' + "`n" + ($products -join ",`n") + "`n]}"
})
$checked = ConvertTo-Json -InputObject $AsOf -Compress
$json = '{"checked":' + $checked + ',"lists":[' + "`n" + ($listJson -join ",`n") + "`n]}"
$output = Join-Path $PSScriptRoot '../disinfectant-data.js'
[IO.File]::WriteAllText($output, "// Generated from EPA tables by tools/refresh-disinfectants.ps1.`nwindow.epaDisinfectants = $json`n")
