import { precioQueRige, type PrecioVigente } from '../dominio/reglas-de-precio.js';
import type { FormaDeLaborDto, LaborDto, PrecioRigeDto, VistaDeLabores } from './dto/labor.dto.js';
import type { LocalidadDeLabores } from './puertos/puertos-de-labores.js';

export interface LoQueSeAgregaALasLabores extends VistaDeLabores {
  hoy: string;
  conCultivos: boolean;
  precios: readonly PrecioVigente[];
  localidades: readonly LocalidadDeLabores[];
}

/** El precio que rige hoy en general y en cada finca que tiene el suyo. */
function preciosDe(formaDeLaborId: string, datos: LoQueSeAgregaALasLabores): PrecioRigeDto[] {
  const conPrecio = new Set(datos.precios.filter((p) => p.formaDeLaborId === formaDeLaborId).map((p) => p.localidadId));
  const rigen: PrecioRigeDto[] = [];
  for (const localidadId of conPrecio) {
    const rige = precioQueRige(datos.precios, { formaDeLaborId, localidadId, fecha: datos.hoy });
    if (!rige || rige.localidadId !== localidadId) continue;
    const localidad = datos.localidades.find((l) => l.id === localidadId);
    rigen.push({
      id: rige.id,
      localidadId,
      localidadNombre: localidad?.nombre ?? null,
      precio: datos.verPrecios ? rige.precio : null,
      vigenteDesde: rige.vigenteDesde,
    });
  }
  return rigen;
}

function formaVisible(forma: FormaDeLaborDto, datos: LoQueSeAgregaALasLabores): FormaDeLaborDto {
  return {
    ...forma,
    m2PorUnidad: datos.conCultivos ? forma.m2PorUnidad : null,
    preciosVigentes: preciosDe(forma.id, datos),
  };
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
