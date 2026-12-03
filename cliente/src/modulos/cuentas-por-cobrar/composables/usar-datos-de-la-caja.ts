import { computed, onMounted, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiCaja } from '../servicios/caja.api';
import type {
  Arqueo,
  Caja,
  ConceptoDeCaja,
  MedioDePago,
  Movimiento,
  ResumenDelTurno,
  Turno,
} from '../servicios/tipos-de-caja';
import { arqueoDeCierreVigente, cajasConTurnos, ultimoTurnoCerrado } from './datos-del-turno';

const P = 'cuentas-por-cobrar';
type Puede = (permiso: string) => boolean;
const porNombre = (a: { nombre: string }, b: { nombre: string }): number => a.nombre.localeCompare(b.nombre, 'es');

function crearEstado() {
  return {
    cajas: ref<Caja[]>([]),
    cajaId: ref<string | null>(null),
    turno: ref<Turno | null>(null),
    turnoParaReabrir: ref<Turno | null>(null),
    resumen: ref<ResumenDelTurno | null>(null),
    movimientos: ref<Movimiento[]>([]),
    arqueos: ref<Arqueo[]>([]),
    enTransito: ref<Movimiento[]>([]),
    cargando: ref(true),
    fallo: ref(false),
    /** Las cajas no se pudieron traer: no es lo mismo que no tener caja. */
    falloDeCajas: ref(false),
    /** Número de la última carga pedida: lo que llega de una anterior se descarta. */
    carga: { numero: 0 },
  };
}
type Estado = ReturnType<typeof crearEstado>;

/** Lo del turno abierto que la persona puede ver; cada lectura pide su permiso. */
async function cargarLoDelTurno(estado: Estado, turnoId: string, puede: Puede): Promise<void> {
  const numero = estado.carga.numero;
  const [resumen, movimientos, arqueos] = await Promise.all([
    puede(`${P}.turnos.ver`) ? apiCaja.resumen(turnoId) : null,
    puede(`${P}.movimientos.ver`) ? apiCaja.movimientos({ turnoId }) : [],
    puede(`${P}.arqueos.ver`) ? apiCaja.arqueos(turnoId) : [],
  ]);
  if (numero !== estado.carga.numero) return;
  [estado.resumen.value, estado.movimientos.value, estado.arqueos.value] = [resumen, movimientos, arqueos];
}

/** Deja la pantalla sin turno ni nada que cuelgue de él. */
function vaciarElTurno(estado: Estado): void {
  estado.turno.value = estado.turnoParaReabrir.value = estado.resumen.value = null;
  estado.movimientos.value = estado.arqueos.value = [];
}

/**
 * El turno abierto de la caja elegida; si no hay, el último cerrado para quien puede reabrirlo. */
async function cargarTurno(estado: Estado, puede: Puede, numero: number): Promise<void> {
  const cajaId = estado.cajaId.value;
  if (!cajaId) return vaciarElTurno(estado);
  const abierto = (await apiCaja.turnos({ cajaId, estado: 'abierto' }))[0] ?? null;
  if (numero !== estado.carga.numero) return;
  if (abierto) {
    estado.turnoParaReabrir.value = null;
    estado.turno.value = abierto;
    return cargarLoDelTurno(estado, abierto.id, puede);
  }
  vaciarElTurno(estado);
  if (!puede(`${P}.turnos.reabrir`)) return;
  const cerrados = await apiCaja.turnos({ cajaId, estado: 'cerrado' });
  if (numero === estado.carga.numero) estado.turnoParaReabrir.value = ultimoTurnoCerrado(cerrados);
}

/** Los catálogos que piden las ventanas: se traen al abrir la primera y se conservan. */
function usarCatalogos() {
  const medios = ref<MedioDePago[]>([]);
  const conceptos = ref<ConceptoDeCaja[]>([]);
  const faltan = ref(false);
  let traidos = false;

  async function traer(): Promise<void> {
    if (traidos) return;
    const [losMedios, losConceptos] = await Promise.all([apiCaja.medios(), apiCaja.conceptos()]);
    medios.value = losMedios.filter((medio) => medio.activo).sort(porNombre);
    conceptos.value = losConceptos.filter((concepto) => concepto.activo).sort(porNombre);
    traidos = true;
    faltan.value = false;
  }

  return { medios, conceptos, faltan, traer };
}

type Avisos = ReturnType<typeof usarAvisos>;

/** Vuelve a pedir todo lo del turno y lo que está en tránsito; si falla avisa con el mensaje del servidor. */
function crearRecarga(estado: Estado, avisos: Avisos, puede: Puede) {
  return async function recargar(): Promise<void> {
    const numero = ++estado.carga.numero;
    estado.cargando.value = true;
    estado.fallo.value = false;
    try {
      const verTransito = puede(`${P}.movimientos.ver`);
      const [, enTransito] = await Promise.all([
        cargarTurno(estado, puede, numero),
        verTransito ? apiCaja.movimientos({ confirmacion: 'en_transito' }) : [],
      ]);
      if (numero === estado.carga.numero) estado.enTransito.value = enTransito;
    } catch (error) {
      if (numero !== estado.carga.numero) return;
      estado.fallo.value = true;
      avisos.error(error instanceof Error ? error.message : 'No se pudo cargar la caja. Intente de nuevo.');
    } finally {
      if (numero === estado.carga.numero) estado.cargando.value = false;
    }
  };
}

/** Trae las cajas al abrir; si hay una sola, la elige. */
async function traerLasCajas(estado: Estado, avisos: Avisos): Promise<void> {
  estado.falloDeCajas.value = false;
  try {
    estado.cajas.value = cajasConTurnos(await apiCaja.cajas());
    estado.cajaId.value = estado.cajas.value.length === 1 ? estado.cajas.value[0]!.id : null;
  } catch (error) {
    estado.falloDeCajas.value = true;
    avisos.error(error instanceof Error ? error.message : 'No se pudieron traer las cajas.');
  }
}

/** Las cajas, el turno abierto de la elegida y todo lo que se ve de él. */
export function usarDatosDeLaCaja() {
  const avisos = usarAvisos();
  const estado = crearEstado();
  const recargar = crearRecarga(estado, avisos, usarSesion().puede);

  const reintentar = async (): Promise<void> => {
    if (estado.falloDeCajas.value) await traerLasCajas(estado, avisos);
    await recargar();
  };

  onMounted(async () => {
    await traerLasCajas(estado, avisos);
    await recargar();
  });
  return {
    ...estado,
    recargar,
    reintentar,
    elegirCaja: (id: string | null) => {
      estado.cajaId.value = id;
      vaciarElTurno(estado);
      return recargar();
    },
    cierreHecho: computed(() => arqueoDeCierreVigente(estado.arqueos.value)),
    catalogos: usarCatalogos(),
  };
}

export type DatosDeLaCaja = ReturnType<typeof usarDatosDeLaCaja>;
