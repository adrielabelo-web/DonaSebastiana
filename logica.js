/* Dona Sebastiana · links de compra, vídeo e pequenos comportamentos.
   Este arquivo é a fonte: _bastidores\montar.cjs cola o conteúdo dele no fim do index.html. */
(function () {
  "use strict";

  // Link de checkout da Kiwify. O site vende só o caderninho; as ofertas extras ficam por conta do checkout.
  var CHECKOUT = { caderninho: "https://pay.kiwify.com.br/kX2Z2YT" };

  // Endereço dos perfis. Enquanto estiver vazio, o botão daquela rede não aparece.
  var REDES = { instagram: "", facebook: "", tiktok: "" };

  // Parâmetros de campanha que seguem junto para o checkout. O fbclid é o identificador do clique no anúncio:
  // com ele no link, os eventos do checkout saem ligados ao anúncio mesmo se o script da Utmify atrasar ou falhar.
  var PASSAR = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "src", "sck", "fbclid"];
  var doc = document.documentElement;
  doc.classList.add("js");

  function comOrigem(url) {
    try {
      var u = new URL(url), q = new URLSearchParams(location.search);
      PASSAR.forEach(function (k) { if (q.get(k) && !u.searchParams.has(k)) u.searchParams.set(k, q.get(k)); });
      return u.toString();
    } catch (e) { return url; }
  }

  // roda depois que a página terminou de carregar (ou em no máximo 4 s, se a rede estiver lenta)
  function depois(fn) {
    var feito = false;
    function ir() { if (feito) return; feito = true; fn(); }
    if (document.readyState === "complete") ir();
    else { window.addEventListener("load", ir); setTimeout(ir, 4000); }
  }

  // Botões de compra.
  // O toque vai para o Pixel como evento próprio, CliqueComprar, com a posição do botão, e conta uma vez por visita.
  // O InitiateCheckout NÃO sai daqui: quem dispara é a Kiwify, quando o checkout abre de verdade. Se o site
  // disparasse também, cada pessoa contaria duas vezes no Gerenciador de Anúncios.
  var CHAVE_CLIQUE = "ds_clique_comprar";
  var jaContou = false;
  try { jaContou = sessionStorage.getItem(CHAVE_CLIQUE) === "1"; } catch (e) {}
  function contarClique(id, pos) {
    // sem o Pixel na página (primeiro segundo da visita) não marca nada: o próximo toque ainda conta
    if (jaContou || typeof window.fbq !== "function") return;
    jaContou = true;
    try { sessionStorage.setItem(CHAVE_CLIQUE, "1"); } catch (e) {}
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: "clique_comprar", produto: id, posicao: pos });
    window.fbq("trackCustom", "CliqueComprar", { content_name: id, posicao: pos });
  }
  document.querySelectorAll("[data-produto]").forEach(function (a) {
    var id = a.getAttribute("data-produto"), link = CHECKOUT[id];
    if (link) { a.href = comOrigem(link); a.target = "_blank"; a.rel = "noopener"; }
    a.addEventListener("click", function () { contarClique(id, a.getAttribute("data-pos") || ""); });
  });

  // links das redes
  document.querySelectorAll("[data-rede]").forEach(function (a) {
    var url = REDES[a.getAttribute("data-rede")];
    if (url) { a.href = url; a.target = "_blank"; a.rel = "noopener"; }
    else if (a.parentNode && a.parentNode.tagName === "LI") a.parentNode.hidden = true;
  });
  document.querySelectorAll(".redes").forEach(function (ul) { if (!ul.querySelector("li:not([hidden])")) ul.hidden = true; });

  // Vídeo da vó.
  // Por baixo fica o vídeo completo, que só começa a ser baixado quando a pessoa aperta.
  // Por cima roda uma prévia curta, leve e sem som (o navegador não deixa tocar com som sem um toque).
  // No toque, o vídeo completo começa do início, com som, e a prévia sai da frente.
  document.querySelectorAll("[data-video]").forEach(function (cx) {
    var filme = cx.querySelector("[data-filme]"), previa = cx.querySelector("[data-previa]"), bt = cx.querySelector("[data-tocar]");
    if (!filme) return;
    var comSom = false, solto = false;

    function evento(nome, fb) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ event: nome });
      if (typeof window.fbq === "function") window.fbq("trackCustom", fb);
    }

    // tira a prévia e o botão da frente: dali em diante valem os controles do próprio vídeo
    function soltar() {
      if (solto) return; solto = true;
      if (previa) {
        try { previa.pause(); previa.removeAttribute("src"); previa.load(); } catch (e) {}
        previa.hidden = true;
      }
      if (bt) bt.hidden = true;
      cx.classList.remove("video--mudo");
      cx.classList.remove("video--espera");
      filme.controls = true;
    }

    function ouvir() {
      if (comSom) return; comSom = true;
      cx.classList.add("video--espera");
      filme.muted = false;
      var p;
      try { p = filme.play(); } catch (e) { soltar(); }
      if (p && p.catch) p.catch(function () { soltar(); });
      setTimeout(soltar, 8000); // rede muito lenta: depois de 8 s mostra o vídeo com os controles dele
      evento("vsl_play", "VSLPlay");
    }

    filme.addEventListener("playing", soltar);
    filme.addEventListener("ended", function () { if (comSom) evento("vsl_fim", "VSLFim"); });
    if (bt) bt.addEventListener("click", ouvir);

    // A prévia só começa depois que a capa do vídeo já foi pintada na tela (e com a aba visível),
    // para o download dela não disputar rede com o topo da página.
    var economia = navigator.connection && navigator.connection.saveData;
    function iniciarPrevia() {
      if (comSom || solto || !previa || economia) return;
      var p;
      try {
        previa.muted = true; previa.defaultMuted = true; previa.setAttribute("muted", "");
        previa.src = previa.getAttribute("data-previa");
        p = previa.play();
      } catch (e) { return; }
      // se o navegador bloquear, fica só a capa com o botão grande de play
      if (p && p.then) p.then(function () { if (!comSom) cx.classList.add("video--mudo"); }).catch(function () {});
    }
    (function () {
      var feito = false;
      var quadro = window.requestAnimationFrame || function (f) { setTimeout(f, 16); };
      function ir() {
        if (feito) return;
        if (document.hidden) { document.addEventListener("visibilitychange", ir); return; } // aba em segundo plano: espera aparecer
        feito = true;
        document.removeEventListener("visibilitychange", ir);
        iniciarPrevia();
      }
      // capa carregada, dois quadros desenhados e mais um respiro: aí a capa já está na tela
      function depoisDaCapa() { quadro(function () { quadro(function () { setTimeout(ir, 250); }); }); }
      var capa = filme.getAttribute("poster");
      if (capa) { var im = new Image(); im.onload = depoisDaCapa; im.onerror = depoisDaCapa; im.src = capa; }
      // garantias, caso a capa demore
      window.addEventListener("load", function () { setTimeout(ir, 1500); });
      setTimeout(ir, 4500);
    })();
  });

  // Depoimentos: a faixa passa sozinha pra esquerda, devagar e sem fim. Encostou o dedo (ou o mouse), para;
  // soltou, espera um pouco e volta a andar de onde a pessoa deixou. Só anda quando está na tela.
  // Quem pediu menos movimento no celular só arrasta com o dedo. Sem JavaScript, é uma fileira que arrasta.
  document.querySelectorAll("[data-carrossel]").forEach(function (jan) {
    var trilho = jan.querySelector("[data-trilho]");
    if (!trilho || !trilho.children.length) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window) || !window.requestAnimationFrame) return;
    var VEL = 32; // pixels por segundo
    var originais = Array.prototype.slice.call(trilho.children);
    var jogo = 0, pos = 0, ultimo = 0, rodando = false, visivel = false;
    var segura = false, ateQuando = 0, ressincronizar = false;
    function copiar() {
      var c = 0;
      // copia a fileira até sobrar uma volta inteira além da largura da tela
      while (c < 6 && trilho.scrollWidth < 2 * (originais[originais.length - 1].offsetLeft + originais[originais.length - 1].offsetWidth) + jan.clientWidth) {
        originais.forEach(function (el) {
          var cp = el.cloneNode(true);
          cp.setAttribute("aria-hidden", "true");
          trilho.appendChild(cp);
        });
        c++;
      }
    }
    function medir() {
      var prox = trilho.children[originais.length];
      jogo = prox ? prox.offsetLeft - originais[0].offsetLeft : 0;
    }
    // fotos do carrossel (poucos KB): já busca agora. Com "lazy", o Safari só busca quando a foto entra de lado
    // e ela apareceria vazia por um instante. As cópias herdam isso.
    Array.prototype.forEach.call(trilho.querySelectorAll("img"), function (im) { im.loading = "eager"; });
    copiar();
    medir();
    if (!jogo) return;
    function quadro(t) {
      if (!rodando) return;
      var dt = ultimo ? Math.min(t - ultimo, 64) : 16;
      ultimo = t;
      if (!segura && Date.now() >= ateQuando) {
        if (ressincronizar) { pos = jan.scrollLeft; ressincronizar = false; }
        pos += VEL * dt / 1000;
        if (pos >= jogo) pos -= jogo;
        jan.scrollLeft = pos;
      }
      requestAnimationFrame(quadro);
    }
    function ligar() {
      if (rodando || !visivel || document.hidden) return;
      rodando = true; ultimo = 0; ressincronizar = true;
      requestAnimationFrame(quadro);
    }
    function desligar() { rodando = false; }
    function parar() { segura = true; }
    function soltar(espera) { segura = false; ateQuando = Date.now() + espera; ressincronizar = true; }
    jan.addEventListener("touchstart", parar, { passive: true });
    jan.addEventListener("touchend", function () { soltar(2500); }, { passive: true });
    jan.addEventListener("touchcancel", function () { soltar(2500); }, { passive: true });
    jan.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") parar(); });
    jan.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") soltar(600); });
    jan.addEventListener("wheel", function () { ateQuando = Date.now() + 2500; ressincronizar = true; }, { passive: true });
    jan.addEventListener("focusin", parar);
    jan.addEventListener("focusout", function () { soltar(600); });
    new IntersectionObserver(function (es) {
      visivel = es[0].isIntersecting;
      if (visivel) ligar(); else desligar();
    }).observe(jan);
    document.addEventListener("visibilitychange", function () { if (document.hidden) desligar(); else ligar(); });
    window.addEventListener("resize", function () { medir(); ressincronizar = true; });
  });

  // Faixa de fotos do fechamento: duas fileiras que andam em sentidos opostos (a animação é do CSS).
  // Aqui são feitas as cópias que fecham a volta, só quando a pessoa chega perto: as fotos ficam no fim da página
  // e não podem disputar rede com o topo. A faixa só anda enquanto aparece na tela.
  // Sem JavaScript ou com "menos movimento" ligado, as fileiras ficam paradas.
  document.querySelectorAll("[data-sabores]").forEach(function (fx) {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;
    fx.classList.add("sabores--fora");
    // As cópias só são feitas perto da hora: uma <img> copiada começa a baixar na mesma hora, mesmo com loading="lazy".
    var perto = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return;
      perto.disconnect();
      Array.prototype.forEach.call(fx.querySelectorAll(".sabores__fila"), function (fila) {
        Array.prototype.slice.call(fila.children).forEach(function (im) {
          im.loading = "eager";
          var cp = im.cloneNode(true);
          cp.setAttribute("aria-hidden", "true");
          fila.appendChild(cp);
        });
      });
      fx.classList.add("sabores--anda");
    }, { rootMargin: "1000px 0px" });
    perto.observe(fx);
    new IntersectionObserver(function (es) {
      if (es[0].isIntersecting) fx.classList.remove("sabores--fora"); else fx.classList.add("sabores--fora");
    }).observe(fx);
  });

  // ano do rodapé
  var ano = document.querySelector("[data-ano]");
  if (ano) ano.textContent = new Date().getFullYear();

  // Entrada suave do que está abaixo da tela. O próprio IntersectionObserver diz onde cada bloco está,
  // sem obrigar o navegador a recalcular o layout.
  var calmo = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!calmo && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      var alt = window.innerHeight;
      es.forEach(function (e) {
        var el = e.target;
        if (e.isIntersecting) {
          if (el.classList.contains("rv")) el.classList.add("is-in");
          io.unobserve(el);
        } else if (!el.classList.contains("rv") && e.boundingClientRect.top >= alt) {
          el.classList.add("rv");
        }
      });
    }, { rootMargin: "0px 0px -6% 0px" });
    document.querySelectorAll(".secao h2, .cartao, .praquem li, .fatos, .moldura, .gente li, .duvidas details, .abre__foto").forEach(function (el) { io.observe(el); });
  }

  // letra de mão (Caveat): só depois que a página abriu, porque ela só aparece mais abaixo
  depois(function () {
    try {
      if (!("FontFace" in window) || !document.fonts) return;
      var f = new FontFace("Caveat", "url(fonts/caveat-pt.woff2) format('woff2')", { weight: "600", style: "normal" });
      f.load().then(function (pronta) { document.fonts.add(pronta); }).catch(function () {});
    } catch (e) {}
  });
})();
