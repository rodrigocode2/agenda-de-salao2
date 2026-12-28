// Primeiro acesso: perguntar quem e a pessoa e aceitar o link de convite (?salao=Nome).
(function () {
    var formProf = document.getElementById('login-prof-nome');
    var formAdmin = document.getElementById('login-admin-email');
    if (!formProf || !formAdmin) return;
    var cardProf = formProf.closest('.glass-water');
    var cardAdmin = formAdmin.closest('.glass-water');
    var grade = cardAdmin.parentElement;

    var caixa = document.createElement('div');
    caixa.id = 'hc-quem';
    caixa.style.cssText = 'position:relative;z-index:10;display:flex;flex-direction:column;gap:12px;max-width:420px;margin:0 auto;text-align:center';
    var titulo = document.createElement('p');
    titulo.style.cssText = 'color:#fff;font-weight:800;font-size:18px';
    titulo.textContent = 'Quem é você?';
    caixa.appendChild(titulo);

    function botao(texto, aoClicar) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = texto;
        b.style.cssText = 'padding:16px;border-radius:14px;border:1px solid rgba(255,255,255,.2);background:#18181b;color:#fff;font-weight:700;font-size:15px;cursor:pointer';
        b.onclick = aoClicar;
        caixa.appendChild(b);
        return b;
    }
    var voltar = document.createElement('button');
    voltar.type = 'button';
    voltar.textContent = '← Voltar';
    voltar.style.cssText = 'position:relative;z-index:10;display:none;margin:0 auto;color:#d4d4d8;text-decoration:underline;font-size:14px;cursor:pointer';

    function mostrar(card) {
        caixa.style.display = card ? 'none' : 'flex';
        voltar.style.display = card ? 'block' : 'none';
        grade.style.display = card ? '' : 'none';
        grade.style.gridTemplateColumns = 'minmax(0,1fr)';
        grade.style.maxWidth = '28rem';
        cardProf.style.display = card === cardProf ? '' : 'none';
        cardAdmin.style.display = card === cardAdmin ? '' : 'none';
    }
    botao('Sou dono(a) do salão', function () { mostrar(cardAdmin); });
    botao('Trabalho no salão', function () { mostrar(cardProf); });
    voltar.onclick = function () { mostrar(null); };
    grade.parentElement.insertBefore(caixa, grade);
    grade.parentElement.insertBefore(voltar, grade);
    mostrar(null);

    var salao = new URLSearchParams(location.search).get('salao');
    if (salao) {
        document.getElementById('login-prof-estabelecimento').value = salao;
        mostrar(cardProf);
        if (localStorage.getItem('hairconcept_viu_abertura') !== 'sim') {
            try { Auth.entrarDoSistema(); } catch (e) {}
        }
    }
})();
