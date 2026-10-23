let categoriasGlobais = []; 
let produtosGlobaisAdmin = [];
let dicPesosGlobais = [];
let clientesGlobais = []; // Nova variável para o CRM
let pedidoAbertoImpressao = null; 
let conexaoRealtimePedidos = null;
let filtroEsgotadosAtivo = false; 
let subAbaPedidosAtiva = 'entrega';
let configsLojaAdmin = {};

// ==========================================
// INICIALIZAÇÃO E NAVEGAÇÃO
// ==========================================
async function verificarSessao() {
    const { data: { session } } = await window.supabaseClient.auth.getSession();
    if (!session) return window.location.href = 'login.html';
    
    document.getElementById('body-painel').classList.remove('hidden');
    await carregarConfiguracoes();
    await carregarCategorias();
    await carregarPesos();
    carregarProdutos();
    carregarClientes(); // Inicia a base de clientes
    aplicarFiltrosPedidos();
}
verificarSessao();

window.sair = async () => {
    await window.supabaseClient.auth.signOut();
    window.location.href = 'login.html';
};

window.mudarAba = function(aba) {
    ['pedidos', 'produtos', 'categorias', 'configuracoes', 'pesos', 'clientes'].forEach(sec => {
        document.getElementById(`sec-${sec}`).classList.add('hidden');
        document.getElementById(`tab-${sec}`).classList.remove('tab-active', 'border-b-2');
        document.getElementById(`tab-${sec}`).classList.add('text-gray-500', 'border-transparent');
    });
    document.getElementById(`sec-${aba}`).classList.remove('hidden');
    document.getElementById(`tab-${aba}`).classList.add('tab-active', 'border-b-2');
    document.getElementById(`tab-${aba}`).classList.remove('text-gray-500', 'border-transparent');
};

async function uploadImagem(id) {
    const input = document.getElementById(id);
    if (!input || input.files.length === 0) return null;
    
    const fd = new FormData();
    fd.append('file', input.files[0]);
    fd.append('upload_preset', window.CONFIG.CLOUDINARY_PRESET);
    
    try {
        const r = await fetch(window.CONFIG.CLOUDINARY_URL, { method: 'POST', body: fd });
        return (await r.json()).secure_url;
    } catch { return null; }
}

// ==========================================
// CONFIGURAÇÕES DA LOJA E PWA DINÂMICO
// ==========================================
async function carregarConfiguracoes() {
    const { data } = await window.supabaseClient.from('configuracoes').select('*').eq('id', 1).single();
    if (data) {
        configsLojaAdmin = data;
        document.getElementById('conf-nome').value = data.nome_loja;
        document.getElementById('conf-zap').value = data.telefone_whatsapp;
        
        document.getElementById('conf-entrega').checked = data.aceita_entrega;
        document.getElementById('conf-retirada').checked = data.aceita_retirada;
        document.getElementById('conf-min-ent').value = data.minimo_entrega;
        document.getElementById('conf-taxa-ent').value = data.taxa_entrega;
        document.getElementById('conf-min-ret').value = data.minimo_retirada;
        document.getElementById('conf-taxa-ret').value = data.taxa_retirada;
        document.getElementById('conf-modo-venda').value = data.modo_venda || 'ambos';
        
        const msgPadrao = 'Olá {nome}, o seu pedido #{id} foi separado e pesado! 🥦⚖️\n\n*Resumo Exato:*\n{itens}\n*Taxa:* R$ {taxa}\n*Total Final:* {total}\n\nO pedido já está pronto para si! Agradecemos a preferência.';
        document.getElementById('conf-msg-zap').value = data.mensagem_whatsapp || msgPadrao;
        
        document.title = data.nome_loja + " | Gestão";
        document.getElementById('nome-admin').innerText = data.nome_loja;
        
        if (data.logo_url) {
            document.getElementById('dynamic-favicon').href = data.logo_url;
            document.getElementById('logo-admin').src = data.logo_url;
            document.getElementById('logo-admin').classList.remove('hidden');
            
            const appleIcon = document.getElementById('pwa-apple-icon');
            if(appleIcon) appleIcon.href = data.logo_url;

            const manifestDinamico = {
                name: "Gestão - " + data.nome_loja,
                short_name: "Gestão",
                description: "Painel de controle para separação e faturamento",
                start_url: "/painel.html",
                display: "standalone",
                background_color: "#f3f4f6",
                theme_color: "#111827",
                orientation: "portrait",
                icons: [ { src: data.logo_url, sizes: "192x192", type: "image/png" }, { src: data.logo_url, sizes: "512x512", type: "image/png" } ]
            };
            const blob = new Blob([JSON.stringify(manifestDinamico)], { type: 'application/json' });
            const manifestLink = document.getElementById('pwa-manifest');
            if(manifestLink) manifestLink.href = URL.createObjectURL(blob);
        }
    }
}

document.getElementById('form-config').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btn-salvar-config');
    btn.innerText = 'A guardar...'; btn.disabled = true;
    
    let p = {
        nome_loja: document.getElementById('conf-nome').value,
        telefone_whatsapp: document.getElementById('conf-zap').value,
        aceita_entrega: document.getElementById('conf-entrega').checked,
        aceita_retirada: document.getElementById('conf-retirada').checked,
        minimo_entrega: parseFloat(document.getElementById('conf-min-ent').value || 0),
        taxa_entrega: parseFloat(document.getElementById('conf-taxa-ent').value || 0),
        minimo_retirada: parseFloat(document.getElementById('conf-min-ret').value || 0),
        taxa_retirada: parseFloat(document.getElementById('conf-taxa-ret').value || 0),
        modo_venda: document.getElementById('conf-modo-venda').value,
        mensagem_whatsapp: document.getElementById('conf-msg-zap').value
    };
    
    const u = await uploadImagem('conf-img-file');
    if (u) p.logo_url = u;
    
    await window.supabaseClient.from('configuracoes').update(p).eq('id', 1);
    alert("Definições e Regras atualizadas com sucesso!");
    document.getElementById('conf-img-file').value = '';
    carregarConfiguracoes();
    btn.innerText = 'Guardar Definições'; btn.disabled = false;
});

// ==========================================
// BASE DE CLIENTES (CRM)
// ==========================================
async function carregarClientes() {
    const { data } = await window.supabaseClient.from('clientes').select('*').order('created_at', { ascending: false });
    clientesGlobais = data || [];
    filtrarAdminClientes();
}

window.filtrarAdminClientes = function() {
    let clis = clientesGlobais;
    const termo = document.getElementById('busca-clientes').value.toLowerCase();
    const tipo = document.getElementById('filtro-tipo-cliente').value;
    
    if (tipo) clis = clis.filter(c => c.tipo_pessoa === tipo);
    if (termo) {
        clis = clis.filter(c => 
            c.nome.toLowerCase().includes(termo) || 
            c.documento.includes(termo) ||
            (c.nome_gestor && c.nome_gestor.toLowerCase().includes(termo))
        );
    }
    
    const tb = document.getElementById('tabela-clientes');
    if (clis.length === 0) {
        tb.innerHTML = '<tr><td colspan="5" class="p-4 text-center text-gray-500 font-bold">Nenhum cliente encontrado.</td></tr>';
        return;
    }
    
    tb.innerHTML = clis.map(c => {
        const dataRegisto = new Date(c.created_at).toLocaleDateString('pt-PT');
        const contatos = c.tipo_pessoa === 'PF' 
            ? `<a href="https://wa.me/55${c.telefone.replace(/\D/g,'')}" target="_blank" class="text-green-600 hover:underline flex items-center gap-1"><svg class="w-3 h-3" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51h-.57c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg> ${c.telefone}</a>` 
            : `<a href="https://wa.me/55${c.telefone.replace(/\D/g,'')}" target="_blank" class="text-green-600 hover:underline block text-xs">Empresa: ${c.telefone}</a>
               <a href="https://wa.me/55${(c.telefone_gestor||'').replace(/\D/g,'')}" target="_blank" class="text-blue-600 hover:underline block text-xs">Gestor: ${c.telefone_gestor||'N/A'}</a>`;

        const badgeTipo = c.tipo_pessoa === 'PF' 
            ? `<span class="bg-gray-100 text-gray-600 px-2 py-1 rounded font-black text-[10px]">FÍSICA</span>` 
            : `<span class="bg-blue-100 text-blue-800 px-2 py-1 rounded font-black text-[10px]">JURÍDICA</span>`;

        return `
        <tr class="hover:bg-gray-50 transition border-b border-gray-100">
            <td class="p-3">
                <p class="font-bold text-gray-800">${c.nome}</p>
                ${c.nome_gestor ? `<p class="text-xs text-gray-500 font-medium">Gestor: ${c.nome_gestor}</p>` : ''}
            </td>
            <td class="p-3 text-center">${badgeTipo}</td>
            <td class="p-3 font-medium text-gray-600">${c.documento}</td>
            <td class="p-3 font-medium">${contatos}</td>
            <td class="p-3 text-right font-medium text-gray-500">${dataRegisto}</td>
        </tr>`;
    }).join('');
};

window.exportarClientesCSV = function() {
    if(clientesGlobais.length === 0) return alert("Não há clientes para exportar.");
    
    let csv = "Tipo Pessoa;Nome ou Razao Social;Documento;WhatsApp Principal;Nome do Gestor;WhatsApp do Gestor;Data Registo\n";
    clientesGlobais.forEach(c => {
        const dt = new Date(c.created_at).toLocaleDateString('pt-PT');
        csv += `"${c.tipo_pessoa}";"${c.nome}";"${c.documento}";"${c.telefone}";"${c.nome_gestor || ''}";"${c.telefone_gestor || ''}";"${dt}"\n`;
    });
    
    // Adiciona BOM para o Excel ler acentos do UTF-8 corretamente
    const blob = new Blob(["\uFEFF" + csv], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clientes_hortifruti_${new Date().getTime()}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
};

// ==========================================
// CATEGORIAS
// ==========================================
async function carregarCategorias() {
    const { data } = await window.supabaseClient.from('categorias').select('*').order('nome');
    categoriasGlobais = data || [];
    const ls = document.getElementById('lista-categorias'), sl = document.getElementById('prod-categoria'), fl = document.getElementById('filtro-cat-admin');
    ls.innerHTML = ''; sl.innerHTML = '<option value="">Atribuir a uma Categoria...</option>'; fl.innerHTML = '<option value="">Todas as Categorias</option>';
    
    categoriasGlobais.forEach(c => {
        ls.innerHTML += `<li class="flex justify-between items-center p-4 border-b hover:bg-gray-50 transition"><span class="font-bold text-gray-700">${c.nome}</span><button onclick="apagarCategoria('${c.id}')" class="text-red-500 font-bold bg-red-50 hover:bg-red-100 px-3 py-1 rounded transition">Remover</button></li>`;
        sl.innerHTML += `<option value="${c.id}">${c.nome}</option>`; fl.innerHTML += `<option value="${c.id}">${c.nome}</option>`;
    });
}
document.getElementById('form-categoria').addEventListener('submit', async (e) => {
    e.preventDefault();
    await window.supabaseClient.from('categorias').insert([{ nome: document.getElementById('cat-nome').value }]);
    document.getElementById('cat-nome').value = ''; carregarCategorias();
});
window.apagarCategoria = async (id) => {
    if (confirm("Confirma a exclusão? Os produtos desta categoria ficarão sem categoria.")) {
        await window.supabaseClient.from('categorias').delete().eq('id', id);
        carregarCategorias(); carregarProdutos();
    }
};

// ==========================================
// DICIONÁRIO DE PESOS PADRÃO (SUPABASE)
// ==========================================
async function carregarPesos() {
    const { data, error } = await window.supabaseClient.from('pesos_padrao').select('*').order('nome');
    if (error) console.error("Erro no Dicionário:", error);
    dicPesosGlobais = data || [];
    renderizarPesos();
}

window.renderizarPesos = function() {
    const termo = document.getElementById('busca-pesos').value.toLowerCase();
    const tb = document.getElementById('lista-pesos');
    const removerAcentos = (str) => str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const termoNorm = removerAcentos(termo);
    const filtrados = dicPesosGlobais.filter(p => removerAcentos(p.nome.toLowerCase()).includes(termoNorm));
    
    if (filtrados.length === 0) {
        tb.innerHTML = '<tr><td colspan="3" class="p-4 text-center text-gray-500 font-bold">Nenhum peso encontrado na base de dados.</td></tr>';
        return;
    }

    tb.innerHTML = filtrados.map(p => `
        <tr class="hover:bg-blue-50 transition border-b border-gray-100">
            <td class="p-3 font-bold text-gray-800">${p.nome}</td>
            <td class="p-3 font-black text-green-700 text-center">${p.peso_medio.toFixed(3)}</td>
            <td class="p-3 text-right">
                <button onclick="editarPeso('${p.id}', '${p.nome.replace(/'/g, "\\'")}', ${p.peso_medio})" class="text-blue-600 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded font-bold transition mr-1">Editar</button>
                <button onclick="apagarPeso('${p.id}')" class="text-red-500 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded font-bold transition">Excluir</button>
            </td>
        </tr>
    `).join('');
};

document.getElementById('form-pesos').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btn-salvar-peso');
    btn.disabled = true; btn.innerText = 'A gravar...';
    const id = document.getElementById('peso-id').value;
    const nome = document.getElementById('peso-nome').value.trim();
    const peso = parseFloat(document.getElementById('peso-valor').value);
    
    try {
        if(id) await window.supabaseClient.from('pesos_padrao').update({ nome, peso_medio: peso }).eq('id', id);
        else {
            const { error } = await window.supabaseClient.from('pesos_padrao').insert([{ nome, peso_medio: peso }]);
            if (error) throw error;
        }
        limparFormPeso(); await carregarPesos();
    } catch (err) { alert("Erro ao guardar. O nome já existe ou a tabela está bloqueada."); } 
    finally { btn.disabled = false; btn.innerText = 'Gravar na Lista'; }
});

window.editarPeso = function(id, nome, valor) {
    document.getElementById('peso-id').value = id; document.getElementById('peso-nome').value = nome; document.getElementById('peso-valor').value = valor;
    document.getElementById('peso-nome').focus(); window.scrollTo({ top: 0, behavior: 'smooth' });
};
window.limparFormPeso = function() { document.getElementById('form-pesos').reset(); document.getElementById('peso-id').value = ''; };
window.apagarPeso = async function(id) { if(confirm("Pretende remover este peso?")) { await window.supabaseClient.from('pesos_padrao').delete().eq('id', id); await carregarPesos(); } };

// ==========================================
// PRODUTOS
// ==========================================
window.verificarCampoPeso = function() {
    const tipo = document.getElementById('prod-tipo').value;
    if (tipo === 'peso') document.getElementById('box-peso-medio').classList.remove('hidden');
    else document.getElementById('box-peso-medio').classList.add('hidden');
};

document.getElementById('prod-nome').addEventListener('input', (e) => {
    const nomeDigitado = e.target.value.toLowerCase().trim();
    const hint = document.getElementById('hint-peso');
    const removerAcentos = (str) => str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const nomeNorm = removerAcentos(nomeDigitado);
    
    if (nomeNorm.length < 3) {
        document.getElementById('box-peso-medio').classList.remove('bg-green-50', 'border-green-200'); document.getElementById('box-peso-medio').classList.add('bg-blue-50', 'border-blue-100');
        hint.classList.add('hidden'); return;
    }

    let match = dicPesosGlobais.find(p => removerAcentos(p.nome.toLowerCase()) === nomeNorm);
    if (!match) match = dicPesosGlobais.find(p => removerAcentos(p.nome.toLowerCase()).includes(nomeNorm));
    
    if(match) {
        document.getElementById('prod-peso-medio').value = match.peso_medio;
        document.getElementById('box-peso-medio').classList.add('bg-green-50', 'border-green-200'); document.getElementById('box-peso-medio').classList.remove('bg-blue-50', 'border-blue-100');
        hint.innerHTML = `✨ Baseado no Dicionário: <b>${match.nome}</b>`; hint.classList.remove('hidden');
    } else {
        document.getElementById('box-peso-medio').classList.remove('bg-green-50', 'border-green-200'); document.getElementById('box-peso-medio').classList.add('bg-blue-50', 'border-blue-100');
        hint.classList.add('hidden');
    }
});

window.abrirModalProduto = function(id = null) {
    document.getElementById('form-produto').reset(); document.getElementById('prod-id').value = ''; document.getElementById('prod-img-antiga').value = '';
    document.getElementById('modal-prod-titulo').innerText = 'Novo Produto'; document.getElementById('box-peso-medio').classList.remove('hidden'); document.getElementById('hint-peso').classList.add('hidden');
    document.getElementById('box-peso-medio').classList.add('bg-blue-50', 'border-blue-100');
    
    if (id) {
        const p = produtosGlobaisAdmin.find(x => x.id === id);
        if (p) {
            document.getElementById('prod-id').value = p.id; document.getElementById('prod-nome').value = p.nome; document.getElementById('prod-preco').value = p.preco_base;
            document.getElementById('prod-tipo').value = p.tipo_venda; document.getElementById('prod-peso-medio').value = p.peso_medio; document.getElementById('prod-categoria').value = p.categoria_id || '';
            document.getElementById('prod-estoque').checked = p.em_estoque; document.getElementById('prod-img-antiga').value = p.imagem_url || '';
            document.getElementById('modal-prod-titulo').innerText = 'Editar Produto'; verificarCampoPeso();
        }
    }
    document.getElementById('modal-produto').classList.remove('hidden');
};

document.getElementById('form-produto').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btn-salvar-prod'); btn.disabled = true; btn.innerText = 'A processar...';
    const id = document.getElementById('prod-id').value; const imgNova = await uploadImagem('prod-img-file');
    
    const obj = {
        nome: document.getElementById('prod-nome').value, preco_base: parseFloat(document.getElementById('prod-preco').value),
        tipo_venda: document.getElementById('prod-tipo').value, peso_medio: parseFloat(document.getElementById('prod-peso-medio').value || 0.1),
        categoria_id: document.getElementById('prod-categoria').value || null, em_estoque: document.getElementById('prod-estoque').checked,
        imagem_url: imgNova || document.getElementById('prod-img-antiga').value || null
    };
    
    if (id) await window.supabaseClient.from('produtos').update(obj).eq('id', id); else await window.supabaseClient.from('produtos').insert([obj]);
    document.getElementById('modal-produto').classList.add('hidden'); carregarProdutos(); btn.disabled = false; btn.innerText = 'Gravar Produto';
});

async function carregarProdutos() {
    const { data } = await window.supabaseClient.from('produtos').select(`*, categorias(nome)`).order('nome');
    produtosGlobaisAdmin = data || []; processarFiltrosAdmin();
}

window.filtrarAdminProdutos = function() { processarFiltrosAdmin(); };
window.filtrarEsgotados = function() {
    filtroEsgotadosAtivo = !filtroEsgotadosAtivo; const btn = document.getElementById('btn-esgotados');
    if (filtroEsgotadosAtivo) { btn.classList.replace('bg-red-50', 'bg-red-600'); btn.classList.replace('text-red-600', 'text-white'); } 
    else { btn.classList.replace('bg-red-600', 'bg-red-50'); btn.classList.replace('text-white', 'text-red-600'); } processarFiltrosAdmin();
};

function processarFiltrosAdmin() {
    let prods = produtosGlobaisAdmin; const cat = document.getElementById('filtro-cat-admin').value; const termoDigitado = document.getElementById('busca-produto').value.toLowerCase();
    const removerAcentos = (str) => str.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); const termoNorm = removerAcentos(termoDigitado);
    if (termoNorm) prods = prods.filter(p => removerAcentos(p.nome.toLowerCase()).includes(termoNorm));
    if (cat) prods = prods.filter(p => p.categoria_id === cat);
    if (filtroEsgotadosAtivo) prods = prods.filter(p => !p.em_estoque);
    renderizarTabelaAdmin(prods);
}

function renderizarTabelaAdmin(produtos) {
    const tb = document.getElementById('tabela-produtos'); tb.innerHTML = '';
    if (!produtos.length) { tb.innerHTML = '<tr><td colspan="5" class="p-4 text-center text-gray-500 font-bold">Nenhum produto encontrado.</td></tr>'; return; }
    produtos.forEach(p => {
        tb.innerHTML += `<tr class="hover:bg-gray-50 transition"><td class="p-3 font-bold flex items-center gap-3 text-gray-800"><img src="${p.imagem_url || 'https://via.placeholder.com/30'}" class="w-10 h-10 rounded-lg object-cover shadow-sm border border-gray-100">${p.nome}</td><td class="p-3 text-gray-500 text-xs font-bold uppercase tracking-wider">${p.categorias ? p.categorias.nome : 'N/A'}</td><td class="p-3 font-black text-green-700">R$ ${p.preco_base.toFixed(2)}<span class="font-normal text-xs text-gray-400">/${p.tipo_venda === 'peso' ? 'kg' : 'un'}</span></td><td class="p-3 text-center"><label class="relative inline-flex items-center cursor-pointer"><input type="checkbox" onchange="toggleStock('${p.id}', ${!p.em_estoque})" ${p.em_estoque ? 'checked' : ''} class="sr-only peer"><div class="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-600"></div></label></td><td class="p-3 text-right"><div class="flex justify-end gap-2"><button onclick="abrirModalProduto('${p.id}')" class="text-blue-600 bg-blue-50 px-3 py-1.5 font-bold rounded hover:bg-blue-100 transition">Editar</button><button onclick="apagarProd('${p.id}')" class="text-red-500 bg-red-50 px-3 py-1.5 font-bold rounded hover:bg-red-100 transition">Excluir</button></div></td></tr>`;
    });
}
window.toggleStock = async (id, est) => { await window.supabaseClient.from('produtos').update({ em_estoque: est }).eq('id', id); carregarProdutos(); };
window.apagarProd = async (id) => { if (confirm("Tem a certeza que deseja excluir este produto?")) { await window.supabaseClient.from('produtos').delete().eq('id', id); carregarProdutos(); } };

// ==========================================
// PEDIDOS E FATURAMENTO
// ==========================================
window.mudarTipoPedido = function(tipo) { subAbaPedidosAtiva = tipo; ['entrega', 'retirada'].forEach(t => { document.getElementById(`subtab-${t}`).className = `flex-1 md:px-6 py-2 rounded-lg font-bold text-sm transition ${tipo === t ? 'subtab-active' : 'text-gray-600 hover:bg-gray-100'}`; }); aplicarFiltrosPedidos(); };
window.alternarInputsData = function() {
    const t = document.getElementById('filtro-tipo-data').value, i = document.getElementById('filtro-data-inicio'), f = document.getElementById('filtro-data-fim');
    i.classList.add('hidden'); f.classList.add('hidden');
    if (t === 'data') { i.classList.remove('hidden'); i.valueAsDate = new Date(); } else if (t === 'periodo') { i.classList.remove('hidden'); f.classList.remove('hidden'); i.valueAsDate = new Date(); f.valueAsDate = new Date(); }
};

window.aplicarFiltrosPedidos = async function() {
    document.getElementById('lista-pedidos').innerHTML = '<p class="text-gray-500 col-span-full py-10 font-bold text-center animate-pulse">A buscar...</p>';
    let q = window.supabaseClient.from('pedidos').select('*').order('created_at', { ascending: false });
    q = q.eq('tipo_pedido', subAbaPedidosAtiva);
    
    const status = document.getElementById('filtro-status-pedidos').value; const tipoData = document.getElementById('filtro-tipo-data').value;
    if (status) q = q.eq('status', status);
    if (tipoData === 'hoje') { const s = new Date(); s.setHours(0, 0, 0, 0); const e = new Date(); e.setHours(23, 59, 59, 999); q = q.gte('created_at', s.toISOString()).lte('created_at', e.toISOString()); } 
    else if (tipoData === 'data') { const d = document.getElementById('filtro-data-inicio').value; if (d) { q = q.gte('created_at', new Date(d + 'T00:00:00').toISOString()).lte('created_at', new Date(d + 'T23:59:59').toISOString()); } } 
    else if (tipoData === 'periodo') { const d = document.getElementById('filtro-data-inicio').value, f = document.getElementById('filtro-data-fim').value; if (d && f) { q = q.gte('created_at', new Date(d + 'T00:00:00').toISOString()).lte('created_at', new Date(f + 'T23:59:59').toISOString()); } }
    
    const { data } = await q; renderizarPedidos(data || []);
    
    if (conexaoRealtimePedidos) { window.supabaseClient.removeChannel(conexaoRealtimePedidos); conexaoRealtimePedidos = null; }
    conexaoRealtimePedidos = window.supabaseClient.channel('novos-pedidos-admin').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'pedidos' }, (p) => {
        if (document.getElementById('filtro-status-pedidos').value !== '' || document.getElementById('filtro-tipo-data').value !== 'hoje' || subAbaPedidosAtiva !== p.new.tipo_pedido) {
            document.getElementById('filtro-status-pedidos').value = ''; document.getElementById('filtro-tipo-data').value = 'hoje'; alternarInputsData(); mudarTipoPedido(p.new.tipo_pedido);
        } else { const ls = document.getElementById('lista-pedidos'); if (ls.innerHTML.includes('Nenhum')) ls.innerHTML = ''; ls.insertAdjacentHTML('afterbegin', cardPedidoHtml(p.new)); }
        try { new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3').play(); } catch (e) {}
    }).subscribe();
};

function renderizarPedidos(pedidos) {
    const ls = document.getElementById('lista-pedidos');
    if (!pedidos.length) { ls.innerHTML = '<p class="text-gray-500 col-span-full py-10 font-bold text-center">Nenhum pedido no filtro.</p>'; return; }
    ls.innerHTML = pedidos.map(cardPedidoHtml).join('');
}

function cardPedidoHtml(p) {
    const dataFormatada = new Date(p.created_at).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' }) + ' ' + new Date(p.created_at).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
    const cor = { 'pendente': 'bg-yellow-100', 'aceito': 'bg-blue-100', 'separacao': 'bg-indigo-100', 'pronto': 'bg-teal-100', 'em_rota': 'bg-purple-100', 'entregue': 'bg-green-100', 'cancelado': 'bg-red-100' }[p.status] || 'bg-gray-100';
    const isRet = p.tipo_pedido === 'retirada'; const finalizado = p.status === 'entregue' || p.status === 'cancelado';
    
    return `<div class="bg-white p-5 rounded-2xl shadow-sm border border-gray-200 flex flex-col hover:shadow-md transition"><div class="flex justify-between items-start mb-3 border-b border-gray-100 pb-3"><div><p class="text-[10px] font-black text-gray-400 uppercase tracking-widest">#${p.id.split('-')[0]} • ${isRet ? '🏪 RETIRADA' : '🛵 ENTREGA'}</p><h4 class="font-black text-gray-900 text-lg leading-tight truncate w-40" title="${p.nome_cliente}">${p.nome_cliente}</h4></div><span class="text-[10px] font-bold bg-gray-100 px-2 py-1 rounded-md text-gray-500">${dataFormatada}</span></div><p class="text-sm text-gray-600 mb-1 font-medium truncate h-5">${p.endereco_entrega || 'Retirar na Loja'}</p><p class="text-xs text-gray-400 mb-4 h-4 overflow-hidden">${p.observacoes || ''}</p><div class="mt-auto"><select onchange="mudarStatus('${p.id}', this.value)" ${finalizado ? 'disabled' : ''} class="w-full mb-3 text-xs font-bold rounded-lg border-0 p-2.5 outline-none cursor-pointer shadow-inner ${cor}"><option value="pendente" ${p.status === 'pendente' ? 'selected' : ''}>Pendente</option><option value="aceito" ${p.status === 'aceito' ? 'selected' : ''}>Aceito</option>${isRet ? `<option value="separacao" ${p.status === 'separacao' ? 'selected' : ''}>Em Separação</option><option value="pronto" ${p.status === 'pronto' ? 'selected' : ''}>Pronto p/ Retirar</option>` : `<option value="em_rota" ${p.status === 'em_rota' ? 'selected' : ''}>Em Rota</option>`}<option value="entregue" ${p.status === 'entregue' ? 'selected' : ''}>${isRet ? 'Retirado' : 'Entregue'}</option><option value="cancelado" ${p.status === 'cancelado' ? 'selected' : ''}>Cancelado</option></select><div class="flex justify-between items-center bg-gray-50 p-3 rounded-xl border border-gray-100"><span class="font-black text-green-700 text-lg">R$ ${p.total.toFixed(2)}</span><button onclick="verDetalhes('${p.id}', ${p.total}, '${p.observacoes}', '${p.telefone_cliente}', '${p.endereco_entrega}', '${p.nome_cliente}', '${p.cpf_cnpj}', '${p.created_at}', '${p.taxa_cobrada}')" class="text-sm bg-gray-900 text-white px-4 py-2 rounded-lg font-bold hover:bg-black shadow-md transition">Ver Detalhes</button></div></div></div>`;
}

window.mudarStatus = async (id, status) => { const { error } = await window.supabaseClient.from('pedidos').update({ status: status }).eq('id', id); if (error) { alert("Erro ao alterar o status."); aplicarFiltrosPedidos(); } };

window.verDetalhes = async (id, tot, obs, tel, end, nome, cpf, data, taxa) => {
    document.getElementById('modal-detalhes').classList.remove('hidden');
    const div = document.getElementById('conteudo-detalhes'); div.innerHTML = '<p class="text-center py-5 font-bold">A carregar itens...</p>';
    document.getElementById('md-ped-id').innerText = `#${id.split('-')[0]}`; document.getElementById('md-ped-nome').innerText = nome; document.getElementById('md-ped-cpf').innerText = `CPF/CNPJ: ${cpf || 'N/A'}`; document.getElementById('md-ped-endereco').innerText = end;
    if (end === 'Retirada na Loja') document.getElementById('box-end-admin').classList.add('hidden'); else document.getElementById('box-end-admin').classList.remove('hidden');
    const zap = document.getElementById('md-ped-zap'); const map = document.getElementById('md-ped-mapa');
    if (tel) { zap.href = `https://wa.me/55${tel.replace(/\D/g, '')}`; zap.classList.remove('hidden'); } else zap.classList.add('hidden');
    if (end !== 'Retirada na Loja') { map.href = `https://maps.google.com/?q=${encodeURIComponent(end)}`; map.classList.remove('hidden'); } else map.classList.add('hidden');
    
    const { data: it } = await window.supabaseClient.from('itens_pedido').select('*').eq('pedido_id', id);
    if (it) {
        pedidoAbertoImpressao = { id_completo: id, id: id.split('-')[0], nome, cpf, end, tel, obs, tot, taxa, data: new Date(data).toLocaleString('pt-PT'), itens: it };
        div.innerHTML = it.map(i => `<div class="bg-gray-50 p-3 rounded-xl border flex flex-col gap-2 items-start shadow-sm mb-2" id="item-row-${i.id}"><div class="flex justify-between w-full items-center"><p class="font-bold text-gray-800 text-sm w-3/5 truncate">${i.nome_produto}</p><p class="font-black text-gray-900 text-sm">R$ <span id="sub-${i.id}">${i.subtotal.toFixed(2)}</span></p></div><div class="flex justify-between items-center w-full bg-white p-1.5 rounded border border-gray-200"><div class="flex items-center gap-1"><input type="number" step="${i.tipo_venda === 'peso' ? '0.001' : '1'}" id="edit-qtd-${i.id}" value="${i.quantidade}" class="w-20 border border-gray-300 rounded p-1.5 text-sm text-center font-bold text-blue-700 outline-none focus:ring-2 focus:ring-blue-500" oninput="recalcularItemAoVivo('${i.id}', ${i.preco_unitario})"><span class="text-xs font-bold text-gray-500">${i.tipo_venda}</span></div><span class="text-xs font-bold text-gray-400">R$ ${i.preco_unitario.toFixed(2)} / ${i.tipo_venda}</span></div></div>`).join('');
        document.getElementById('det-pag').innerText = `${obs} | Taxa: R$ ${parseFloat(taxa || 0).toFixed(2)}`; document.getElementById('det-total').innerText = `R$ ${tot.toFixed(2)}`;
    }
};

window.recalcularItemAoVivo = function(itemId, precoUnitario) { const qtdStr = document.getElementById(`edit-qtd-${itemId}`).value; const qtd = parseFloat(qtdStr) || 0; const novoSub = qtd * precoUnitario; document.getElementById(`sub-${itemId}`).innerText = novoSub.toFixed(2); };

window.salvarEdicaoPesos = async function() {
    if (!pedidoAbertoImpressao) return;
    const btn = document.getElementById('btn-recalcular'); btn.innerText = 'A atualizar...'; btn.disabled = true;
    let novoTotalProdutos = 0;
    const updates = pedidoAbertoImpressao.itens.map(item => {
        const qtdNova = parseFloat(document.getElementById(`edit-qtd-${item.id}`).value) || 0;
        const subNovo = qtdNova * item.preco_unitario; novoTotalProdutos += subNovo;
        return window.supabaseClient.from('itens_pedido').update({ quantidade: qtdNova, subtotal: subNovo }).eq('id', item.id);
    });
    await Promise.all(updates);
    const totalGeral = novoTotalProdutos + parseFloat(pedidoAbertoImpressao.taxa);
    await window.supabaseClient.from('pedidos').update({ total: totalGeral }).eq('id', pedidoAbertoImpressao.id_completo);
    alert("Pesos atualizados e faturados no banco de dados!"); btn.innerText = 'Atualizar Pesos'; btn.disabled = false;
    verDetalhes(pedidoAbertoImpressao.id_completo, totalGeral, pedidoAbertoImpressao.obs, pedidoAbertoImpressao.tel, pedidoAbertoImpressao.end, pedidoAbertoImpressao.nome, pedidoAbertoImpressao.cpf, pedidoAbertoImpressao.data, pedidoAbertoImpressao.taxa); aplicarFiltrosPedidos();
};

window.enviarCobrancaExata = function() {
    if (!pedidoAbertoImpressao) return;
    const p = pedidoAbertoImpressao; const num = p.tel.replace(/\D/g, '');
    let msgTemplate = configsLojaAdmin.mensagem_whatsapp || 'Olá {nome}, o seu pedido #{id} foi separado e pesado! 🥦⚖️\n\n*Resumo Exato:*\n{itens}\n*Taxa:* R$ {taxa}\n*Total Final:* {total}\n\nO pedido já está pronto para si! Agradecemos a preferência.';
    let itensFormatados = '';
    p.itens.forEach(i => { const qtdReal = document.getElementById(`edit-qtd-${i.id}`).value; const subReal = document.getElementById(`sub-${i.id}`).innerText; itensFormatados += `• ${i.nome_produto} - ${qtdReal}${i.tipo_venda} = *R$ ${subReal}*\n`; });
    const totFinal = document.getElementById('det-total').innerText;
    let txtFinal = msgTemplate.replace('{nome}', p.nome).replace('{id}', p.id).replace('{itens}', itensFormatados).replace('{taxa}', parseFloat(p.taxa).toFixed(2)).replace('{total}', totFinal);
    window.open(`https://wa.me/55${num}?text=${encodeURIComponent(txtFinal)}`, '_blank');
};

window.imprimirPedido = function() {
    if (!pedidoAbertoImpressao) return; const p = pedidoAbertoImpressao; const j = window.open('', '_blank', 'width=350,height=600');
    let html = `<html><head><style>body{font-family:monospace;font-size:12px;margin:0;padding:10px;width:300px;color:#000;}.center{text-align:center;}.bold{font-weight:bold;}.linha{border-bottom:1px dashed #000;margin:10px 0;}.flex{display:flex;justify-content:space-between;}</style></head><body><div class="center bold" style="font-size:16px;">${document.getElementById('nome-admin').innerText}</div><div class="center">Pedido #${p.id}</div><div class="center">${p.data}</div><div class="linha"></div><div><span class="bold">Cliente:</span> ${p.nome}</div><div><span class="bold">Tel:</span> ${p.tel}</div>${p.end !== 'Retirada na Loja' ? `<div style="margin-top:5px;"><span class="bold">Endereço:</span> ${p.end}</div>` : '<div class="bold center" style="margin-top:5px;">*** RETIRADA NA LOJA ***</div>'}<div class="linha"></div><div class="bold">ITENS PESADOS:</div>`;
    p.itens.forEach(i => { const qR = document.getElementById(`edit-qtd-${i.id}`).value; const sR = document.getElementById(`sub-${i.id}`).innerText; html += `<div>${i.nome_produto}</div><div class="flex"><span>${qR}x ${i.preco_unitario.toFixed(2)}</span><span>R$ ${sR}</span></div>`; });
    const totFinal = document.getElementById('det-total').innerText;
    html += `<div class="linha"></div><div class="flex"><span>Taxa:</span><span>R$ ${parseFloat(p.taxa).toFixed(2)}</span></div><div class="flex bold" style="font-size:14px;margin-top:5px;"><span>TOTAL:</span><span>${totFinal}</span></div><div class="linha"></div><div><span class="bold">Obs:</span> ${p.obs}</div><div class="center" style="margin-top:20px;">Obrigado!</div><script>window.onload=function(){window.print();window.close();}</script></body></html>`;
    j.document.write(html); j.document.close();
};