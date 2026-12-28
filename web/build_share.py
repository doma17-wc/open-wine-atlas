"""/share-a-map: a wine map for somebody else's website, blog or course page, with the line that credits the atlas.

The page lists the countries and the main regions; every map on a place page links here with its own map in the hash
(#<map address>|<page address>|<name>), so the code can be copied for any of them. The credit is a plain link with our name."""
import json

TITLE = "Add a wine map to your website or course page"
DESC = "Pick a country, a wine region or an appellation, copy the code and paste it on your website, blog or course page. The map stays up to date."


def build(page, write, esc, site, options):
    """options: [(group, [(name, map address, page address)])]"""
    sel = "".join(f'<optgroup label="{esc(g)}">' + "".join(f'<option value="{esc(m)}|{esc(p)}">{esc(n)}</option>' for n, m, p in rows) + "</optgroup>" for g, rows in options)
    first = options[0][1][0]
    code = snippet(site, esc, *first)
    body = (f'<h1>A wine map for your website</h1><p class="lead">Pick a map, copy the code and paste it on your website, blog or course page. '
            "The picture comes from the atlas, so it stays up to date when an outline or a name changes.</p>"
            f'<p><label for="sm-pick">Map</label><br><select id="sm-pick" class="pick">{sel}</select></p>'
            f'<figure class="map wide"><img id="sm-img" src="{esc(first[1])}" width="1600" height="1200" alt="Wine map of {esc(first[0])}"></figure>'
            f'<p><label for="sm-code">Code for your page</label></p><textarea id="sm-code" class="code" readonly rows="7" spellcheck="false">{esc(code)}</textarea>'
            '<p><button type="button" class="cta" id="sm-copy">Copy the code</button> <a class="cta ghost" id="sm-save" download href="' + esc(first[1]) + '">Download the picture</a> <span id="sm-ok" role="status" class="note"></span></p>'
            '<p>Looking for an appellation? Open its page from <a href="/places/">all wine places</a> and choose “Use this map on your website” under the map.</p>'
            '<h2>A map your visitors can move</h2><p>You want them to zoom, click and turn it in 3D, or to see several places at once? <a href="/map-for-your-website">Make an interactive map</a>.</p>'
            '<h2>What we ask</h2><ul class="key"><li>Keep the picture whole, with the line of sources at the bottom.</li>'
            "<li>Name Open Wine Atlas next to it. On a website, the code already does this with a link.</li>"
            "<li>Use it to inform or to teach, not to suggest that we recommend a wine, a school or a shop.</li></ul>"
            '<p class="note">The outlines come from official registers and open data. The licence of each source is on the page of <a href="/licences">data licences</a>. '
            'You need another size, a light version or a map for print? Write to <a href="mailto:hello@openwineatlas.com">hello@openwineatlas.com</a>.</p>'
            "<script>(function(){var S=" + json.dumps(site) + ",$=function(i){return document.getElementById(i)},pick=$('sm-pick');"
            "function e(t){return t.replace(/[&<>\"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c]})}"
            "function show(m,p,n){if(!/^\\/maps\\/[\\w.%~-]+\\/[\\w-]+\\.png$/.test(m)||!/^\\/places\\/[\\w\\/-]+$/.test(p))return;n=n.slice(0,90);"
            "$('sm-img').src=m;$('sm-img').alt='Wine map of '+n;$('sm-save').href=m;$('sm-ok').textContent='';"
            "$('sm-code').value=" + js_snippet() + "}"
            "function pk(){var o=pick.options[pick.selectedIndex],v=o.value.split('|');show(v[0],v[1],o.text)}"
            "function hash(){var v=location.hash.slice(1).replace(/%7C/gi,'|').split('|');if(v.length!==3)return;"
            "var n=v[2];try{n=decodeURIComponent(n)}catch(x){}var i=[].findIndex.call(pick.options,function(o){return o.value===v[0]+'|'+v[1]});"
            "if(i<0&&/^\\/maps\\//.test(v[0])){var o=new Option(n.slice(0,90),v[0]+'|'+v[1]);pick.insertBefore(o,pick.firstChild);i=0}if(i>=0)pick.selectedIndex=i;show(v[0],v[1],n)}"
            "pick.onchange=pk;addEventListener('hashchange',hash);hash();"
            "$('sm-code').onfocus=function(){this.select()};"
            "$('sm-copy').onclick=function(){var t=$('sm-code'),ok=function(){$('sm-ok').textContent='Copied.'},no=function(){t.focus();t.select();$('sm-ok').textContent='Press Ctrl+C or ⌘C to copy.'};"
            "if(navigator.clipboard)navigator.clipboard.writeText(t.value).then(ok,no);else no()}})();</script>")
    write("/share-a-map", page(TITLE, DESC, "/share-a-map", body, [{"@context": "https://schema.org", "@type": "WebPage", "name": TITLE, "description": DESC,
                                                                 "url": site + "/share-a-map", "inLanguage": "en", "isPartOf": {"@id": site + "/#website"}}]))
    return [("/share-a-map", "monthly", "0.6"), ("/map-for-your-website", "monthly", "0.6")]


def snippet(site, esc, name, m, p):
    return (f'<figure>\n  <a href="{site}{p}"><img src="{site}{m}" alt="Wine map of {esc(name)}" width="1600" height="1200" loading="lazy" style="max-width:100%;height:auto"></a>\n'
            f'  <figcaption>Map: <a href="{site}{p}">Open Wine Atlas</a></figcaption>\n</figure>')


def js_snippet():
    """The same code as snippet(), written by the page itself."""
    return ("'<figure>\\n  <a href=\"'+S+p+'\"><img src=\"'+S+m+'\" alt=\"Wine map of '+e(n)+'\" width=\"1600\" height=\"1200\" loading=\"lazy\" style=\"max-width:100%;height:auto\"></a>\\n'"
            "+'  <figcaption>Map: <a href=\"'+S+p+'\">Open Wine Atlas</a></figcaption>\\n</figure>'")
