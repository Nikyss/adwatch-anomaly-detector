(function () {
    "use strict";

    var CONFIG = {
        enabled: true, // ativa ou desativa todo o sistema
        usePopularTests: true, // testa URLs populares conhecidas
        useDynamicPageTests: false, // rastreia URLs externas da página/body/anúncios
        useOnlyPopularTests: false, // se true, ignora URLs dinâmicas da página
        showModal: true, // mostra o modal #antiAdBlock quando detectar
        fillReport: true, // preenche o relatório técnico do modal
        debug: false, // mostra logs no console

        testDelay: 500, // intervalo entre cada URL testada
        timeout: 5500, // tempo máximo para considerar falha
        requiredCycles: 2, // quantas leituras faz antes de confirmar se tem adblock ou não
        delayBetweenCycles: 1500, // pausa entre ciclos
        suspiciousLimit: 60, // acima disso é suspeito
        modalLimit: 80, // acima disso pode mostrar modal
        maxDynamicUrls: 14, // máximo de URLs externas encontradas na página
        modalId: "antiAdBlock"
    };

    if (!CONFIG.enabled) return;

    var POPULAR_TESTS = [
        { name: "Clarity", url: "https://www.clarity.ms/tag/tlh4c4lcn7", weight: 12, type: "tracker" },
        { name: "Cloudflare Insights", url: "https://static.cloudflareinsights.com/beacon.min.js", weight: 12, type: "beacon" },
        { name: "Google Analytics Legacy", url: "https://www.google-analytics.com/analytics.js", weight: 10, type: "analytics" },
        { name: "Google Analytics GTag", url: "https://www.googletagmanager.com/gtag/js?id=G-TEST", weight: 10, type: "tagmanager" },
        { name: "Google Tag Manager", url: "https://www.googletagmanager.com/gtm.js?id=GTM-TEST", weight: 10, type: "tagmanager" },
        { name: "Google Ads", url: "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js", weight: 18, type: "ads" },
        { name: "Google Ads Loader", url: "https://pagead2.googlesyndication.com/pagead/managed/js/adsense/m202401010101/show_ads_impl.js", weight: 16, type: "ads" },
        { name: "DoubleClick", url: "https://googleads.g.doubleclick.net/pagead/id", weight: 18, type: "ads" },
        { name: "Google Syndication", url: "https://tpc.googlesyndication.com/sodar/sodar2.js", weight: 14, type: "ads" },
        { name: "Facebook Pixel", url: "https://connect.facebook.net/en_US/fbevents.js", weight: 10, type: "tracker" },
        { name: "TikTok Pixel", url: "https://analytics.tiktok.com/i18n/pixel/events.js", weight: 10, type: "tracker" },
        { name: "Microsoft Ads UET", url: "https://bat.bing.com/bat.js", weight: 10, type: "tracker" },
        { name: "Hotjar", url: "https://static.hotjar.com/c/hotjar-000000.js?sv=6", weight: 10, type: "tracker" },
        { name: "Yandex Metrica", url: "https://mc.yandex.ru/metrika/tag.js", weight: 10, type: "tracker" },
        { name: "Amazon Ads", url: "https://c.amazon-adsystem.com/aax2/apstag.js", weight: 14, type: "ads" },
        { name: "Taboola", url: "https://cdn.taboola.com/libtrc/unip/loader.js", weight: 14, type: "ads" },
        { name: "Outbrain", url: "https://widgets.outbrain.com/outbrain.js", weight: 14, type: "ads" },
        { name: "Prebid", url: "https://cdn.jsdelivr.net/npm/prebid.js@latest/dist/prebid.js", weight: 8, type: "ads" }
    ];

    var state = {
        cycles: [],
        running: false,
        warned: false
    };

    function log() {
        if (!CONFIG.debug) return;
        console.log.apply(console, ["[AdWatch]"].concat(Array.prototype.slice.call(arguments)));
    }

    function host(url) {
        try {
            return new URL(url).hostname;
        } catch (e) {
            return "";
        }
    }

    function cleanUrl(url) {
        url = String(url || "").replace(/&amp;/g, "&").trim();
        if (!/^https?:\/\//i.test(url)) return "";

        try {
            var u = new URL(url);
            return u.origin + u.pathname + (u.search || "");
        } catch (e) {
            return "";
        }
    }

    function sameSite(url) {
        var h = host(url);
        return !h || h === location.hostname;
    }

    function extractUrlsFromText(text) {
        var out = [];
        var rx = /https?:\/\/[^\s"'<>\\)]+/gi;
        var m;

        while ((m = rx.exec(String(text || ""))) !== null) {
            var url = cleanUrl(m[0]);
            if (url) out.push(url);
        }

        return out;
    }

    function isUsefulExternal(url) {
        if (!url) return false;
        if (sameSite(url)) return false;

        var h = host(url).toLowerCase();
        if (!h) return false;

        if (h.indexOf("fonts.gstatic.com") !== -1) return false;
        if (h.indexOf("fonts.googleapis.com") !== -1) return false;

        if (url.match(/\.(css|woff|woff2|ttf|otf|webp|jpg|jpeg|png|gif|svg|mp4|webm|m3u8)(\?|$)/i)) {
            return false;
        }

        return true;
    }

    function weightForDynamic(url) {
        var h = host(url).toLowerCase();

        if (h.match(/doubleclick|googlesyndication|adservice|adnxs|taboola|outbrain|amazon-adsystem|adsterra|pop|click|banner|push|sfp|ads/)) {
            return 18;
        }

        if (h.match(/track|pixel|clarity|analytics|tagmanager|beacon|cloudflareinsights|hotjar|metrika|facebook|tiktok|bing/)) {
            return 12;
        }

        return 7;
    }

    function dynamicType(url) {
        var h = host(url).toLowerCase();

        if (h.match(/doubleclick|googlesyndication|adservice|adnxs|taboola|outbrain|amazon-adsystem|adsterra|pop|click|banner|push|ads/)) {
            return "ads";
        }

        if (h.match(/track|pixel|clarity|analytics|tagmanager|beacon|cloudflareinsights|hotjar|metrika|facebook|tiktok|bing/)) {
            return "tracker";
        }

        return "external";
    }

    function discoverDynamicTests() {
        if (!CONFIG.useDynamicPageTests || CONFIG.useOnlyPopularTests) return [];

        var urls = [];

        Array.prototype.slice.call(document.querySelectorAll("script[src], iframe[src], img[src], source[src], embed[src], object[data], a[href]")).forEach(function (el) {
            var u = el.src || el.href || el.data || el.getAttribute("data") || "";
            u = cleanUrl(u);
            if (isUsefulExternal(u)) urls.push(u);
        });

        Array.prototype.slice.call(document.querySelectorAll(".ads-embed, .js-ad-watch, [class*='ad'], [id*='ad'], body")).forEach(function (el) {
            urls = urls.concat(extractUrlsFromText(el.innerHTML || ""));
        });

        var seen = {};
        var out = [];

        urls.forEach(function (u) {
            u = cleanUrl(u);
            if (!isUsefulExternal(u)) return;

            var key = u.split("?")[0];
            var h = host(u);

            if (!h || seen[key]) return;

            seen[key] = true;

            out.push({
                name: "Dynamic " + h,
                url: u,
                weight: weightForDynamic(u),
                type: dynamicType(u)
            });
        });

        out.sort(function (a, b) {
            return b.weight - a.weight;
        });

        return out.slice(0, CONFIG.maxDynamicUrls);
    }

    function buildTests() {
        var all = [];

        if (CONFIG.usePopularTests) {
            all = all.concat(POPULAR_TESTS);
        }

        if (!CONFIG.useOnlyPopularTests) {
            all = all.concat(discoverDynamicTests());
        }

        var seen = {};
        var out = [];

        all.forEach(function (t) {
            var u = cleanUrl(t.url);
            if (!u || seen[u]) return;

            seen[u] = true;

            out.push({
                name: t.name || host(u),
                url: u,
                weight: t.weight || 8,
                type: t.type || "external"
            });
        });

        return out;
    }

    function testScript(item) {
        return new Promise(function (resolve) {
            var s = document.createElement("script");
            var done = false;
            var start = Date.now();

            function finish(status, reason) {
                if (done) return;
                done = true;

                try {
                    if (s.parentNode) s.parentNode.removeChild(s);
                } catch (e) {}

                resolve({
                    name: item.name,
                    url: item.url,
                    host: host(item.url),
                    type: item.type,
                    weight: item.weight,
                    status: status,
                    reason: reason,
                    time: Date.now() - start
                });
            }

            s.async = true;
            s.src = item.url + (item.url.indexOf("?") === -1 ? "?" : "&") + "adwatch_nt=" + Date.now();

            s.onload = function () {
                finish("ok", "load");
            };

            s.onerror = function () {
                finish("fail", "error");
            };

            setTimeout(function () {
                finish("fail", "timeout");
            }, CONFIG.timeout);

            document.body.appendChild(s);
        });
    }

    function runQueue(tests, index, results) {
        results = results || [];

        if (index >= tests.length) {
            return Promise.resolve(results);
        }

        var item = tests[index];

        log("Testando:", item.name, item.url);

        return testScript(item).then(function (r) {
            log(r.status === "ok" ? "OK" : "FALHOU", r);

            results.push(r);

            return new Promise(function (resolve) {
                setTimeout(function () {
                    resolve(runQueue(tests, index + 1, results));
                }, CONFIG.testDelay);
            });
        });
    }

    function analyze(results) {
        var totalWeight = 0;
        var failWeight = 0;
        var failCount = 0;
        var okCount = 0;
        var adFail = 0;
        var trackerFail = 0;
        var reasons = [];

        results.forEach(function (r) {
            totalWeight += r.weight;

            if (r.status === "fail") {
                failWeight += r.weight;
                failCount++;

                if (r.type === "ads") adFail++;
                if (r.type === "tracker" || r.type === "beacon" || r.type === "analytics" || r.type === "tagmanager") {
                    trackerFail++;
                }

                reasons.push(r.name + " bloqueado ou inacessível");
            } else {
                okCount++;
            }
        });

        var percent = totalWeight > 0 ? Math.round((failWeight / totalWeight) * 100) : 0;

        if (failCount === 1 && adFail === 0) {
            percent = Math.min(percent, 30);
        }

        if (failCount >= 2 && trackerFail >= 2) {
            percent += 10;
        }

        if (adFail >= 1 && failCount >= 2) {
            percent += 15;
        }

        if (percent > 100) percent = 100;

        return {
            detected: percent >= CONFIG.modalLimit,
            suspicious: percent >= CONFIG.suspiciousLimit,
            score: percent,
            threshold: CONFIG.modalLimit,
            checks: {
                dom: false,
                fetch: failCount > 0,
                braveOpera: isBrave() || isOpera()
            },
            browser: {
                isBrave: isBrave(),
                isOpera: isOpera(),
                userAgent: navigator.userAgent
            },
            reasons: reasons,
            technical: {
                checked_at: new Date().toISOString(),
                percent: percent,
                failWeight: failWeight,
                totalWeight: totalWeight,
                failCount: failCount,
                okCount: okCount,
                adFail: adFail,
                trackerFail: trackerFail,
                usedPopularTests: CONFIG.usePopularTests,
                usedDynamicPageTests: CONFIG.useDynamicPageTests && !CONFIG.useOnlyPopularTests,
                useOnlyPopularTests: CONFIG.useOnlyPopularTests,
                results: results
            }
        };
    }

    function isBrave() {
        return !!(navigator.brave || navigator.userAgent.indexOf("Brave") !== -1);
    }

    function isOpera() {
        return navigator.userAgent.indexOf("OPR/") !== -1 || navigator.userAgent.indexOf("Opera") !== -1;
    }

    function mergeCycles() {
        var latest = state.cycles[state.cycles.length - 1];

        if (!latest) return null;

        var avg = Math.round(state.cycles.reduce(function (sum, r) {
            return sum + r.score;
        }, 0) / state.cycles.length);

        var strongCycles = state.cycles.filter(function (r) {
            return r.score >= CONFIG.modalLimit;
        }).length;

        var finalDetected =
            state.cycles.length >= CONFIG.requiredCycles &&
            strongCycles >= 2 &&
            avg >= CONFIG.suspiciousLimit;

        latest.detected = finalDetected;
        latest.score = avg;
        latest.threshold = CONFIG.modalLimit;
        latest.technical.cycles = state.cycles.map(function (r) {
            return {
                score: r.score,
                detected: r.detected,
                suspicious: r.suspicious,
                failCount: r.technical.failCount,
                adFail: r.technical.adFail,
                trackerFail: r.technical.trackerFail
            };
        });

        if (!finalDetected) {
            latest.reasons.push("O sistema ainda não reuniu leituras suficientes para bloquear com segurança.");
        }

        return latest;
    }

    function showModal(report) {
        window.__fusionAdReport = report;

        if (CONFIG.fillReport) {
            document.dispatchEvent(new CustomEvent("fusionAdReportReady", {
                detail: report
            }));
        }

        var modal = document.getElementById(CONFIG.modalId);

        if (modal && report.detected && CONFIG.showModal) {
            modal.classList.remove("hidden");
            modal.style.display = "flex";
            modal.style.visibility = "visible";
        }
    }

    function hideModal(report) {
        window.__fusionAdReport = report;

        if (CONFIG.fillReport) {
            document.dispatchEvent(new CustomEvent("fusionAdReportReady", {
                detail: report
            }));
        }

        var modal = document.getElementById(CONFIG.modalId);

        if (modal) {
            modal.classList.add("hidden");
            modal.style.display = "none";
            modal.style.visibility = "hidden";
        }
    }

    function runCycle() {
        if (state.running) return;

        state.running = true;

        var tests = buildTests();

        log("Total de testes:", tests.length, tests);

        runQueue(tests, 0, []).then(function (results) {
            var report = analyze(results);

            state.cycles.push(report);

            if (state.cycles.length > CONFIG.requiredCycles) {
                state.cycles.shift();
            }

            var finalReport = mergeCycles() || report;

            log("Relatório:", finalReport);

            if (finalReport.detected) {
                state.warned = true;
                showModal(finalReport);
            } else {
                hideModal(finalReport);
            }

            state.running = false;

            if (!state.warned && state.cycles.length < CONFIG.requiredCycles) {
                setTimeout(runCycle, CONFIG.delayBetweenCycles);
            }
        });
    }

    window.AdWatchNetworkFinal = {
        run: runCycle,
        state: state,
        config: CONFIG,
        popularTests: POPULAR_TESTS
    };

    setTimeout(runCycle, 1200);
})();