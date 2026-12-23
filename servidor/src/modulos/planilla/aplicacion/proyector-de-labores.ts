import { precioQueRige, type PrecioVigente } from '../dominio/reglas-de-precio.js';
import type { FormaDeLaborDto, LaborDto, PrecioRigeDto, VistaDeLabores } from './dto/labor.dto.js';
import type { LocalidadDeLabores } from './puertos/puertos-de-labores.js';

export interface LoQueSeAgregaALasLabores extends VistaDeLabores {
  hoy: string;
  conCultivos: boolean;
  precios: readonly PrecioVigente[];
  localidades: readonly LocalidadDeLabores[];
}

function precioVisible(precio: PrecioVigente, datos: LoQueSeAgregaALasLabores): PrecioRigeDto {
  const { id, localidadId, vigenteDesde } = precio;
  return {
    id,
    localidadId,
    localidadNombre: datos.localidades.find((l) => l.id === localidadId)?.nombre ?? null,
    precio: datos.verPrecios ? precio.precio : null,
    vigenteDesde,
  };
}

/** El precio que rige hoy en general y en cada finca que tiene el suyo. */
function preciosDe(formaDeLaborId: string, datos: LoQueSeAgregaALasLabores): PrecioRigeDto[] {
  const conPrecio = new Set(datos.precios.filter((p) => p.formaDeLaborId === formaDeLaborId).map((p) => p.localidadId));
  const rigen: PrecioRigeDto[] = [];
  for (const localidadId of conPrecio) {
    const rige = precioQueRige(datos.precios, { formaDeLaborId, localidadId, fecha: datos.hoy });
    if (!rige || rige.localidadId !== localidadId) continue;
    rigen.push(precioVisible(rige, datos));
  }
  return rigen;
}

function formaVisible(forma: FormaDeLaborDto, datos: LoQueSeAgregaALasLabores): FormaDeLaborDto {
  return {
    ...forma,
    m2PorUnidad: datos.conCultivos ? forma.m2PorUnidad : null,
    preciosVigentes: preciosDe(forma.id, datos),
    preciosProximos: proximosDe(forma.id, datos),
  };
}

/** El primer precio que entra después de hoy, en general y en cada finca. */
function proximosDe(formaDeLaborId: string, datos: LoQueSeAgregaALasLabores): PrecioRigeDto[] {
  const primeros = new Map<string | null, PrecioVigente>();
  for (const precio of datos.precios) {
    if (precio.formaDeLaborId !== formaDeLaborId || precio.vigenteDesde <= datos.hoy) continue;
    const otro = primeros.get(precio.localidadId);
    if (!otro || precio.vigenteDesde < otro.vigenteDesde) primeros.set(precio.localidadId, precio);
  }
  return [...primeros.values()].map((precio) => precioVisible(precio, datos));
}

/** Lo que ve quien pregunta: sin Cultivos no aparece nada del campo; sin permiso, ningún precio. */
export function proyectarLabor(labor: LaborDto, datos: LoQueSeAgregaALasLabores): LaborDto {
  const oculto = !datos.conCultivos && labor.destinoDelCosto === 'comun_del_campo';
  return {
    ...labor,
    destinoDelCosto: oculto ? null : labor.destinoDelCosto,
    formas: labor.formas.map((forma) => formaVisible(forma, datos)),
  };
}
