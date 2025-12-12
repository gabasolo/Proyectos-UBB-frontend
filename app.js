// **********************************************
// ** CONFIGURACIÓN DE LA API DE RENDER
// **********************************************
// ** PEGAR LA URL DE TU SERVICIO EN RENDER **
const API_BASE_URL = 'https://proyectos-ubb-api.onrender.com'; 
// **********************************************

let isDrawing = false;
let currentHotspot = null;
let isModalOpen = false;
let showAllHotspots = false;

const DOM_ELEMENTS = {
    imageContainer: document.getElementById('image-container'),
    hotspotWrapper: document.getElementById('hotspot-wrapper'),
    mainModal: document.getElementById('main-modal'),
    modalContent: document.getElementById('modal-content'),
    adminBtn: document.getElementById('admin-btn'),
    reportBtn: document.getElementById('report-btn'),
    licitacionBtn: document.getElementById('licitacion-btn'), // NUEVO
    projectImage: document.getElementById('project-image'),
    yearFilterStart: document.getElementById('year-filter-start'),
    yearFilterEnd: document.getElementById('year-filter-end'),
    receptionFilterSi: document.getElementById('filter-recepcionado-si'),
    receptionFilterNo: document.getElementById('filter-recepcionado-no'),
    showButtonsBtn: document.getElementById('show-buttons-btn'),
    hiddenButtonsContainer: document.getElementById('hidden-buttons-container'),
    estudioSueloFilterContainer: document.getElementById('estudio-suelo-filter'),
    estudioSueloFilterSi: document.getElementById('filter-suelo-si'),
    estudioSueloFilterNo: document.getElementById('filter-suelo-no')
};

// **********************************************
// ** CONSTANTES (STORAGE_KEY ELIMINADO)
// **********************************************
const CONSTANTS = {
    // STORAGE_KEY fue ELIMINADO
    TIPO_PROYECTO_OPTIONS: ['Proyecto', 'Obra', 'Recepcionado'],
    ESTADO_OPTIONS: ['Proyecto', 'Bases', 'Licitación', 'Licitación sin Adjudicar', 'Adjudicado', 'Contrato', 'Construcción', 'Terminado', 'Liquidación'],
};


// **********************************************
// ** 1. FUNCIONES DE CONEXIÓN A LA API (CRUD)
// **********************************************

/**
 * Carga todos los hotspots desde la API de Render.
 * @returns {Array} Un array de objetos hotspot.
 */
async function fetchHotspots() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/hotspots`);
        if (!response.ok) {
            throw new Error(`Error al cargar datos: ${response.statusText}`);
        }
        const data = await response.json();
        return data; 
    } catch (error) {
        console.error("Error al obtener los hotspots de la API:", error);
        return []; 
    }
}

/**
 * Guarda o actualiza un hotspot en la API.
 * @param {Object} hotspotData - Datos del hotspot a guardar.
 * @returns {Object} El hotspot guardado con su ID de base de datos.
 */
async function saveHotspotToAPI(hotspotData) {
    const isNew = !hotspotData.id; 
    const method = isNew ? 'POST' : 'PUT';
    const url = isNew ? `${API_BASE_URL}/api/hotspots` : `${API_BASE_URL}/api/hotspots/${hotspotData.id}`;

    try {
        const response = await fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(hotspotData)
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Error ${response.status}: ${errorText}`);
        }

        const savedHotspot = await response.json();
        return savedHotspot;
    } catch (error) {
        console.error(`Error al ${isNew ? 'crear' : 'actualizar'} el hotspot:`, error);
        alert("Error al comunicarse con la API. Revise la consola.");
        throw error;
    }
}

/**
 * Elimina un hotspot de la base de datos a través de la API.
 * @param {number} hotspotId - ID del hotspot a eliminar.
 */
async function deleteHotspotFromAPI(hotspotId) {
    try {
        const response = await fetch(`${API_BASE_URL}/api/hotspots/${hotspotId}`, {
            method: 'DELETE'
        });

        if (!response.ok) {
            throw new Error(`Error al eliminar: ${response.statusText}`);
        }
    } catch (error) {
        console.error("Error al eliminar el hotspot:", error);
        throw error;
    }
}


// **********************************************
// ** 2. LÓGICA DE RENDERIZADO Y UI
// **********************************************

function getStatusClass(estado) {
    const estadoLimpio = estado.toLowerCase().replace(/\s/g, '');
    switch (estadoLimpio) {
        case 'proyecto': return 'bg-red-600 hover:bg-red-700 pulse-red';
        case 'bases':
        case 'licitación':
        case 'licitaciónsinadjudicar': return 'bg-yellow-500 hover:bg-yellow-600 pulse-yellow';
        case 'adjudicado':
        case 'contrato':
        case 'construcción': return 'bg-green-600 hover:bg-green-700 pulse-green';
        case 'terminado':
        case 'liquidación': return 'bg-blue-600 hover:bg-blue-700 pulse-blue';
        default: return 'bg-gray-500 hover:bg-gray-600';
    }
}

function getTypeColor(tipo) {
    switch (tipo) {
        case 'Proyecto': return 'bg-red-600';
        case 'Obra': return 'bg-yellow-500';
        case 'Recepcionado': return 'bg-blue-600';
        default: return 'bg-gray-500';
    }
}

function getEstadoColorClass(estado) {
    const estadoLimpio = estado.toLowerCase().replace(/\s/g, '');
    switch (estadoLimpio) {
        case 'proyecto': return 'text-red-600';
        case 'bases':
        case 'licitación':
        case 'licitaciónsinadjudicar': return 'text-yellow-500';
        case 'adjudicado':
        case 'contrato':
        case 'construcción': return 'text-green-600';
        case 'terminado':
        case 'liquidación': return 'text-blue-600';
        default: return 'text-gray-500';
    }
}

function getTipoColorClass(tipo) {
    switch (tipo) {
        case 'Proyecto': return 'text-red-600';
        case 'Obra': return 'text-yellow-500';
        case 'Recepcionado': return 'text-blue-600';
        default: return 'text-gray-500';
    }
}

function showModal(content) {
    DOM_ELEMENTS.modalContent.innerHTML = content;
    DOM_ELEMENTS.mainModal.classList.remove('hidden');
    isModalOpen = true;
}

function hideModal() {
    DOM_ELEMENTS.mainModal.classList.add('hidden');
    isModalOpen = false;
    currentHotspot = null;
    renderHotspots(); // Volver a renderizar para limpiar el foco
}


// **********************************************
// ** 3. LÓGICA PRINCIPAL (MODIFICADA PARA ASYNC/AWAIT)
// **********************************************

/**
 * Renderiza los hotspots en el mapa, aplicando filtros.
 * Se llama después de cargar datos o después de un filtro/edición.
 */
async function renderHotspots() {
    DOM_ELEMENTS.hotspotWrapper.innerHTML = ''; // Limpiar hotspots existentes
    
    // *****************************************************************
    // ** CAMBIO CRÍTICO: LLAMAR A LA API EN LUGAR DE LOCALSTORAGE
    // *****************************************************************
    const allHotspots = await fetchHotspots(); 
    
    const imageRect = DOM_ELEMENTS.projectImage.getBoundingClientRect();
    const imageWidth = imageRect.width;
    const imageHeight = imageRect.height;
    
    // Obtener valores de filtro
    const startYear = parseInt(DOM_ELEMENTS.yearFilterStart.value) || 0;
    const endYear = parseInt(DOM_ELEMENTS.yearFilterEnd.value) || new Date().getFullYear();
    const recepcionadoFilter = DOM_ELEMENTS.receptionFilterSi.checked && DOM_ELEMENTS.receptionFilterNo.checked 
        ? null // No filtrar por recepcionado
        : DOM_ELEMENTS.receptionFilterSi.checked ? 'Sí' : DOM_ELEMENTS.receptionFilterNo.checked ? 'No' : 'NA'; // NA = nunca mostrar

    const estudioSueloFilter = DOM_ELEMENTS.estudioSueloFilterSi.checked && DOM_ELEMENTS.estudioSueloFilterNo.checked 
        ? null 
        : DOM_ELEMENTS.estudioSueloFilterSi.checked ? 'Sí' : DOM_ELEMENTS.estudioSueloFilterNo.checked ? 'No' : 'NA';

    const visibleHotspots = allHotspots.filter(hotspot => {
        // Filtrar por año
        const hotspotYear = parseInt(hotspot.ano_inicio) || 0;
        const yearMatch = hotspotYear >= startYear && hotspotYear <= endYear;

        // Filtrar por recepcionado
        const recepcionadoMatch = recepcionadoFilter === null || 
                                  (recepcionadoFilter === 'Sí' && hotspot.recepcionado === true) ||
                                  (recepcionadoFilter === 'No' && hotspot.recepcionado === false);

        // Filtrar por estudio de suelo
        const estudioSueloMatch = estudioSueloFilter === null || 
                                  (estudioSueloFilter === 'Sí' && hotspot.estudio_suelo === true) ||
                                  (estudioSueloFilter === 'No' && hotspot.estudio_suelo === false);
                                  
        if (showAllHotspots) return yearMatch && recepcionadoMatch && estudioSueloMatch;
        
        // Si no está en modo administrador, solo mostrar los que tienen estado activo (no Proyecto o Liquidación)
        const estadoLimpio = (hotspot.estado || '').toLowerCase().replace(/\s/g, '');
        const estadoActivoMatch = estadoLimpio !== 'proyecto' && estadoLimpio !== 'liquidación';
        
        return yearMatch && recepcionadoMatch && estudioSueloMatch && estadoActivoMatch;
    });

    visibleHotspots.forEach(hotspot => {
        const x = hotspot.x * imageWidth;
        const y = hotspot.y * imageHeight;

        const hotspotEl = document.createElement('div');
        hotspotEl.classList.add('hotspot');
        hotspotEl.classList.add(getStatusClass(hotspot.estado));
        
        // Usar el ID de la base de datos como data-id
        hotspotEl.dataset.id = hotspot.id; 

        hotspotEl.style.left = `${x}px`;
        hotspotEl.style.top = `${y}px`;

        hotspotEl.addEventListener('click', (e) => {
            e.stopPropagation();
            currentHotspot = hotspot;
            showDetailsModal(hotspot);
        });

        DOM_ELEMENTS.hotspotWrapper.appendChild(hotspotEl);
    });
}

function setupHotspotDrawing() {
    DOM_ELEMENTS.imageContainer.addEventListener('click', (e) => {
        if (!showAllHotspots || isModalOpen) return;
        
        const rect = DOM_ELEMENTS.projectImage.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width;
        const y = (e.clientY - rect.top) / rect.height;

        currentHotspot = {
            x: parseFloat(x.toFixed(4)),
            y: parseFloat(y.toFixed(4)),
            // Aseguramos valores iniciales por defecto
            nombre: 'Nuevo Proyecto',
            tipo_proyecto: CONSTANTS.TIPO_PROYECTO_OPTIONS[0],
            estado: CONSTANTS.ESTADO_OPTIONS[0],
            ano_inicio: new Date().getFullYear(),
            ano_termino: new Date().getFullYear(),
            monto_uf: 0,
            area_m2: 0,
            recepcionado: false,
            estudio_suelo: false,
            descripcion: '',
            licitacion_num: '',
            licitacion_fecha: '',
            contrato_num: '',
            contrato_fecha: ''
        };
        showEditModal(currentHotspot);
    });
}

function getModalHeaderClass(tipo) {
    switch (tipo) {
        case 'Proyecto': return 'modal-header-proyecto';
        case 'Obra': return 'modal-header-obra';
        case 'Recepcionado': return 'modal-header-recepcionado';
        default: return 'bg-gray-500';
    }
}

function showDetailsModal(hotspot) {
    const modalClass = getModalHeaderClass(hotspot.tipo_proyecto);

    const content = `
        <div class="p-4 rounded-t-xl text-white ${modalClass}">
            <h2 class="text-xl font-bold">${hotspot.nombre}</h2>
            <p class="text-sm font-light">${hotspot.tipo_proyecto} - ${hotspot.estado}</p>
        </div>
        <div class="p-6 space-y-3">
            <p><strong class="text-gray-600">Descripción:</strong> ${hotspot.descripcion || 'Sin descripción'}</p>
            <p><strong class="text-gray-600">Año Inicio:</strong> ${hotspot.ano_inicio || 'N/A'}</p>
            <p><strong class="text-gray-600">Año Término:</strong> ${hotspot.ano_termino || 'N/A'}</p>
            <p><strong class="text-gray-600">Monto (UF):</strong> ${hotspot.monto_uf ? hotspot.monto_uf.toLocaleString('es-CL') : 'N/A'}</p>
            <p><strong class="text-gray-600">Área (m²):</strong> ${hotspot.area_m2 ? hotspot.area_m2.toLocaleString('es-CL') : 'N/A'}</p>
            <p><strong class="text-gray-600">Recepcionado:</strong> ${hotspot.recepcionado ? 'Sí' : 'No'}</p>
            <p><strong class="text-gray-600">Estudio de Suelo:</strong> ${hotspot.estudio_suelo ? 'Sí' : 'No'}</p>
            <h3 class="font-bold text-gray-700 mt-4">Información Licitación/Contrato</h3>
            <p><strong class="text-gray-600">N° Licitación:</strong> ${hotspot.licitacion_num || 'N/A'}</p>
            <p><strong class="text-gray-600">Fecha Licitación:</strong> ${hotspot.licitacion_fecha || 'N/A'}</p>
            <p><strong class="text-gray-600">N° Contrato:</strong> ${hotspot.contrato_num || 'N/A'}</p>
            <p><strong class="text-gray-600">Fecha Contrato:</strong> ${hotspot.contrato_fecha || 'N/A'}</p>
        </div>
        <div class="p-4 border-t flex justify-end space-x-2">
            ${showAllHotspots ? 
                `<button onclick="showEditModal(currentHotspot)" class="edit-btn bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-4 rounded">
                    Editar
                </button>
                <button onclick="deleteHotspot(${hotspot.id})" class="delete-btn bg-red-500 hover:bg-red-600 text-white font-bold py-2 px-4 rounded">
                    Eliminar
                </button>` : ''}
            <button onclick="hideModal()" class="close-btn bg-gray-300 hover:bg-gray-400 text-gray-800 font-bold py-2 px-4 rounded">
                Cerrar
            </button>
        </div>
    `;
    showModal(content);
}

function showEditModal(hotspot) {
    const isNew = !hotspot.id;
    const modalClass = getModalHeaderClass(hotspot.tipo_proyecto);

    const tipoOptions = CONSTANTS.TIPO_PROYECTO_OPTIONS.map(tipo => 
        `<option value="${tipo}" ${hotspot.tipo_proyecto === tipo ? 'selected' : ''}>${tipo}</option>`
    ).join('');

    const estadoOptions = CONSTANTS.ESTADO_OPTIONS.map(estado => 
        `<option value="${estado}" ${hotspot.estado === estado ? 'selected' : ''}>${estado}</option>`
    ).join('');

    const content = `
        <form id="hotspot-form" onsubmit="event.preventDefault(); saveHotspot(currentHotspot)">
            <div class="p-4 rounded-t-xl text-white ${modalClass}">
                <h2 class="text-xl font-bold">${isNew ? 'Crear Nuevo Hotspot' : 'Editar Hotspot'}</h2>
                <p class="text-sm font-light">${hotspot.id ? `ID: ${hotspot.id}` : 'Coordenadas nuevas'}</p>
            </div>
            <div class="p-6 space-y-4 max-h-96 overflow-y-auto">
                <input type="hidden" id="hotspot-id" value="${hotspot.id || ''}">
                <input type="hidden" id="hotspot-x" value="${hotspot.x}">
                <input type="hidden" id="hotspot-y" value="${hotspot.y}">

                <label class="block">
                    <span class="text-gray-700">Nombre del Proyecto/Obra:</span>
                    <input id="nombre" type="text" value="${hotspot.nombre || ''}" required class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring focus:ring-blue-500 focus:ring-opacity-50">
                </label>
                
                <label class="block">
                    <span class="text-gray-700">Tipo:</span>
                    <select id="tipo_proyecto" class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring focus:ring-blue-500 focus:ring-opacity-50">
                        ${tipoOptions}
                    </select>
                </label>

                <label class="block">
                    <span class="text-gray-700">Estado:</span>
                    <select id="estado" class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring focus:ring-blue-500 focus:ring-opacity-50">
                        ${estadoOptions}
                    </select>
                </label>

                <div class="grid grid-cols-2 gap-4">
                    <label class="block">
                        <span class="text-gray-700">Año Inicio:</span>
                        <input id="ano_inicio" type="number" value="${hotspot.ano_inicio || new Date().getFullYear()}" class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring focus:ring-blue-500 focus:ring-opacity-50">
                    </label>
                    <label class="block">
                        <span class="text-gray-700">Año Término:</span>
                        <input id="ano_termino" type="number" value="${hotspot.ano_termino || new Date().getFullYear()}" class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring focus:ring-blue-500 focus:ring-opacity-50">
                    </label>
                </div>

                <div class="grid grid-cols-2 gap-4">
                    <label class="block">
                        <span class="text-gray-700">Monto (UF):</span>
                        <input id="monto_uf" type="number" step="any" value="${hotspot.monto_uf || 0}" class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring focus:ring-blue-500 focus:ring-opacity-50">
                    </label>
                    <label class="block">
                        <span class="text-gray-700">Área (m²):</span>
                        <input id="area_m2" type="number" step="any" value="${hotspot.area_m2 || 0}" class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring focus:ring-blue-500 focus:ring-opacity-50">
                    </label>
                </div>

                <label class="block">
                    <span class="text-gray-700">Descripción:</span>
                    <textarea id="descripcion" rows="3" class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring focus:ring-blue-500 focus:ring-opacity-50">${hotspot.descripcion || ''}</textarea>
                </label>
                
                <div class="flex items-center space-x-4">
                    <label class="flex items-center">
                        <input id="recepcionado" type="checkbox" ${hotspot.recepcionado ? 'checked' : ''} class="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500">
                        <span class="ml-2 text-gray-700">Recepcionado</span>
                    </label>
                    <label class="flex items-center">
                        <input id="estudio_suelo" type="checkbox" ${hotspot.estudio_suelo ? 'checked' : ''} class="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500">
                        <span class="ml-2 text-gray-700">Estudio de Suelo</span>
                    </label>
                </div>

                <h3 class="font-bold text-gray-700 mt-4 border-t pt-4">Información Licitación/Contrato</h3>
                <div class="grid grid-cols-2 gap-4">
                    <label class="block">
                        <span class="text-gray-700">N° Licitación:</span>
                        <input id="licitacion_num" type="text" value="${hotspot.licitacion_num || ''}" class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring focus:ring-blue-500 focus:ring-opacity-50">
                    </label>
                    <label class="block">
                        <span class="text-gray-700">Fecha Licitación:</span>
                        <input id="licitacion_fecha" type="text" value="${hotspot.licitacion_fecha || ''}" placeholder="dd/mm/aaaa" class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring focus:ring-blue-500 focus:ring-opacity-50">
                    </label>
                </div>
                <div class="grid grid-cols-2 gap-4">
                    <label class="block">
                        <span class="text-gray-700">N° Contrato:</span>
                        <input id="contrato_num" type="text" value="${hotspot.contrato_num || ''}" class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring focus:ring-blue-500 focus:ring-opacity-50">
                    </label>
                    <label class="block">
                        <span class="text-gray-700">Fecha Contrato:</span>
                        <input id="contrato_fecha" type="text" value="${hotspot.contrato_fecha || ''}" placeholder="dd/mm/aaaa" class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring focus:ring-blue-500 focus:ring-opacity-50">
                    </label>
                </div>
            </div>
            <div class="p-4 border-t flex justify-end space-x-2">
                <button type="submit" class="bg-green-500 hover:bg-green-600 text-white font-bold py-2 px-4 rounded">
                    ${isNew ? 'Crear Hotspot' : 'Guardar Cambios'}
                </button>
                <button type="button" onclick="hideModal()" class="bg-gray-300 hover:bg-gray-400 text-gray-800 font-bold py-2 px-4 rounded">
                    Cancelar
                </button>
            </div>
        </form>
    `;
    showModal(content);
}

/**
 * Guarda los datos del formulario de edición.
 * @param {Object} hotspot - El objeto hotspot (existente o nuevo).
 */
async function saveHotspot(hotspot) {
    // 1. Recolectar datos del formulario
    const form = document.getElementById('hotspot-form');
    const data = {
        id: form.querySelector('#hotspot-id').value ? parseInt(form.querySelector('#hotspot-id').value) : null,
        x: parseFloat(form.querySelector('#hotspot-x').value),
        y: parseFloat(form.querySelector('#hotspot-y').value),
        nombre: form.querySelector('#nombre').value,
        tipo_proyecto: form.querySelector('#tipo_proyecto').value,
        estado: form.querySelector('#estado').value,
        ano_inicio: parseInt(form.querySelector('#ano_inicio').value) || null,
        ano_termino: parseInt(form.querySelector('#ano_termino').value) || null,
        monto_uf: parseFloat(form.querySelector('#monto_uf').value) || null,
        area_m2: parseFloat(form.querySelector('#area_m2').value) || null,
        recepcionado: form.querySelector('#recepcionado').checked,
        estudio_suelo: form.querySelector('#estudio_suelo').checked,
        descripcion: form.querySelector('#descripcion').value,
        licitacion_num: form.querySelector('#licitacion_num').value,
        licitacion_fecha: form.querySelector('#licitacion_fecha').value,
        contrato_num: form.querySelector('#contrato_num').value,
        contrato_fecha: form.querySelector('#contrato_fecha').value,
    };

    // 2. Validación
    if (!data.nombre || data.x === null || data.y === null) {
        alert("Por favor, complete el nombre del proyecto.");
        return;
    }

    try {
        // *****************************************************************
        // ** CAMBIO CRÍTICO: LLAMAR A LA FUNCIÓN DE API
        // *****************************************************************
        await saveHotspotToAPI(data);
        
        // 3. Éxito y recarga
        await renderHotspots(); 
        hideModal();
    } catch (error) {
        // El error ya fue alertado dentro de saveHotspotToAPI
        console.error("Fallo al guardar en la API.", error);
    }
}

/**
 * Elimina un hotspot de la base de datos.
 * @param {number} hotspotId - ID del hotspot a eliminar.
 */
async function deleteHotspot(hotspotId) {
    if (!confirm("¿Está seguro de que desea eliminar permanentemente este punto de interés?")) {
        return;
    }

    try {
        // *****************************************************************
        // ** CAMBIO CRÍTICO: LLAMAR A LA FUNCIÓN DE API
        // *****************************************************************
        await deleteHotspotFromAPI(hotspotId);
        
        // Éxito y recarga
        await renderHotspots(); 
        hideModal();
    } catch (error) {
        alert("Error al eliminar el punto. Por favor, revisa la consola.");
        console.error("Fallo al eliminar en la API.", error);
    }
}


// **********************************************
// ** 4. LÓGICA DE REPORTES (SIN CAMBIOS DE API)
// **********************************************

async function showReportModal() {
    const allHotspots = await fetchHotspots(); 
    
    // Función de comparación para ordenar
    const compareHotspots = (a, b) => {
        const estadoOrder = CONSTANTS.ESTADO_OPTIONS.indexOf(a.estado) - CONSTANTS.ESTADO_OPTIONS.indexOf(b.estado);
        if (estadoOrder !== 0) return estadoOrder;
        return (a.ano_inicio || 0) - (b.ano_inicio || 0);
    };

    const sortedHotspots = allHotspots.sort(compareHotspots);

    const tableRows = sortedHotspots.map(hotspot => `
        <tr class="hover:bg-gray-50 border-b transition duration-150 ease-in-out">
            <td class="px-4 py-2 text-sm text-gray-500">${hotspot.id}</td>
            <td class="px-4 py-2 text-sm font-medium ${getTipoColorClass(hotspot.tipo_proyecto)}">${hotspot.tipo_proyecto}</td>
            <td class="px-4 py-2 text-sm font-semibold ${getEstadoColorClass(hotspot.estado)}">${hotspot.estado}</td>
            <td class="px-4 py-2 text-sm text-gray-900">${hotspot.nombre}</td>
            <td class="px-4 py-2 text-sm text-gray-900">${hotspot.ano_inicio || ''}</td>
            <td class="px-4 py-2 text-sm text-gray-900">${hotspot.ano_termino || ''}</td>
            <td class="px-4 py-2 text-sm text-gray-900">${hotspot.monto_uf ? hotspot.monto_uf.toLocaleString('es-CL') : ''}</td>
            <td class="px-4 py-2 text-sm text-gray-900">${hotspot.area_m2 ? hotspot.area_m2.toLocaleString('es-CL') : ''}</td>
            <td class="px-4 py-2 text-sm text-gray-900">${hotspot.recepcionado ? 'Sí' : 'No'}</td>
            <td class="px-4 py-2 text-sm text-gray-900">${hotspot.estudio_suelo ? 'Sí' : 'No'}</td>
        </tr>
    `).join('');

    const content = `
        <div class="modal-header-proyecto p-4 rounded-t-xl text-white">
            <h2 class="text-xl font-bold">Reporte General de Proyectos y Obras</h2>
        </div>
        <div class="p-4 max-h-[80vh] overflow-hidden flex flex-col">
            <div class="report-table-container overflow-y-auto flex-1">
                <table class="min-w-full divide-y divide-gray-200">
                    <thead class="report-table-header">
                        <tr>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-10">ID</th>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tipo</th>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Estado</th>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Nombre</th>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Inicio</th>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Término</th>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Monto (UF)</th>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Área (m²)</th>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Recep.</th>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Suelo</th>
                        </tr>
                    </thead>
                    <tbody class="bg-white divide-y divide-gray-200">
                        ${tableRows}
                    </tbody>
                </table>
            </div>
            <div class="mt-4 flex justify-end">
                <button onclick="hideModal()" class="close-btn bg-gray-300 hover:bg-gray-400 text-gray-800 font-bold py-2 px-4 rounded">
                    Cerrar
                </button>
            </div>
        </div>
    `;

    showModal(content);
}

async function showLicitacionReportModal() {
    const allHotspots = await fetchHotspots();
    const licitacionHotspots = allHotspots.filter(h => h.licitacion_num || h.contrato_num);

    // Ordenar por fecha de licitación más reciente
    const sortedHotspots = licitacionHotspots.sort((a, b) => {
        const dateA = a.licitacion_fecha ? new Date(a.licitacion_fecha.split('/').reverse().join('-')) : new Date(0);
        const dateB = b.licitacion_fecha ? new Date(b.licitacion_fecha.split('/').reverse().join('-')) : new Date(0);
        return dateB - dateA; // Orden descendente (más reciente primero)
    });

    const tableRows = sortedHotspots.map(hotspot => `
        <tr class="hover:bg-gray-50 border-b transition duration-150 ease-in-out">
            <td class="px-4 py-2 text-sm text-gray-500">${hotspot.id}</td>
            <td class="px-4 py-2 text-sm font-semibold ${getEstadoColorClass(hotspot.estado)}">${hotspot.estado}</td>
            <td class="px-4 py-2 text-sm text-gray-900">${hotspot.nombre}</td>
            <td class="px-4 py-2 text-sm text-gray-900">${hotspot.licitacion_num || 'N/A'}</td>
            <td class="px-4 py-2 text-sm text-gray-900">${hotspot.licitacion_fecha || 'N/A'}</td>
            <td class="px-4 py-2 text-sm text-gray-900">${hotspot.contrato_num || 'N/A'}</td>
            <td class="px-4 py-2 text-sm text-gray-900">${hotspot.contrato_fecha || 'N/A'}</td>
            <td class="px-4 py-2 text-sm text-gray-900">${hotspot.monto_uf ? hotspot.monto_uf.toLocaleString('es-CL') : ''}</td>
        </tr>
    `).join('');

    const content = `
        <div class="modal-header-obra p-4 rounded-t-xl text-white">
            <h2 class="text-xl font-bold">Reporte de Licitaciones y Contratos</h2>
        </div>
        <div class="p-4 max-h-[80vh] overflow-hidden flex flex-col">
            <div class="report-table-container overflow-y-auto flex-1">
                <table class="min-w-full divide-y divide-gray-200">
                    <thead class="report-table-header">
                        <tr>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-10">ID</th>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Estado</th>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Nombre</th>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">N° Licitación</th>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Fecha Licitación</th>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">N° Contrato</th>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Fecha Contrato</th>
                            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Monto (UF)</th>
                        </tr>
                    </thead>
                    <tbody class="bg-white divide-y divide-gray-200">
                        ${tableRows}
                    </tbody>
                </table>
            </div>
            <div class="mt-4 flex justify-end">
                <button onclick="hideModal()" class="close-btn bg-gray-300 hover:bg-gray-400 text-gray-800 font-bold py-2 px-4 rounded">
                    Cerrar
                </button>
            </div>
        </div>
    `;

    showModal(content);
}

// **********************************************
// ** 5. INICIALIZACIÓN
// **********************************************

function init() {
    // Inicialización del filtro de años
    const currentYear = new Date().getFullYear();
    DOM_ELEMENTS.yearFilterStart.value = 2010;
    DOM_ELEMENTS.yearFilterEnd.value = currentYear;

    // Manejadores de eventos
    DOM_ELEMENTS.adminBtn.addEventListener('click', () => {
        showAllHotspots = !showAllHotspots;
        if (showAllHotspots) {
            DOM_ELEMENTS.hiddenButtonsContainer.classList.remove('hidden');
            DOM_ELEMENTS.showButtonsBtn.classList.add('hidden');
            document.getElementById('leyenda-proyecto').classList.remove('hidden');
            DOM_ELEMENTS.estudioSueloFilterContainer.classList.remove('hidden');

            alert('Modo Administrador ACTIVADO. Ahora puedes crear, editar y ver todos los puntos, incluyendo Proyectos y Liquidación.');
            setupHotspotDrawing();
        } else {
            DOM_ELEMENTS.hiddenButtonsContainer.classList.add('hidden');
            DOM_ELEMENTS.showButtonsBtn.classList.remove('hidden');
            document.getElementById('leyenda-proyecto').classList.add('hidden');
            DOM_ELEMENTS.estudioSueloFilterContainer.classList.add('hidden');
            alert('Modo Administrador DESACTIVADO. Solo verás puntos Activos.');
        }
        renderHotspots();
    });

    DOM_ELEMENTS.mainModal.addEventListener('click', (event) => {
        if (event.target === DOM_ELEMENTS.mainModal) {
            hideModal();
        }
    });

    DOM_ELEMENTS.yearFilterStart.addEventListener('input', renderHotspots);
    DOM_ELEMENTS.yearFilterEnd.addEventListener('input', renderHotspots);
    
    DOM_ELEMENTS.receptionFilterSi.addEventListener('change', renderHotspots);
    DOM_ELEMENTS.receptionFilterNo.addEventListener('change', renderHotspots);

    DOM_ELEMENTS.estudioSueloFilterSi.addEventListener('change', renderHotspots);
    DOM_ELEMENTS.estudioSueloFilterNo.addEventListener('change', renderHotspots);

    DOM_ELEMENTS.reportBtn.addEventListener('click', (event) => {
        event.preventDefault();
        showReportModal();
    });
    
    DOM_ELEMENTS.licitacionBtn.addEventListener('click', (event) => {
        event.preventDefault();
        showLicitacionReportModal();
    });

    DOM_ELEMENTS.showButtonsBtn.addEventListener('click', () => {
        showAllHotspots = true;
        DOM_ELEMENTS.hiddenButtonsContainer.classList.remove('hidden');
        DOM_ELEMENTS.showButtonsBtn.classList.add('hidden');
        document.getElementById('leyenda-proyecto').classList.remove('hidden');
        DOM_ELEMENTS.estudioSueloFilterContainer.classList.remove('hidden');
        renderHotspots();
    });

    // Iniciar el renderizado con la llamada a la API
    renderHotspots(); 
}

// Inicia la aplicación al cargar la página
window.onload = init;