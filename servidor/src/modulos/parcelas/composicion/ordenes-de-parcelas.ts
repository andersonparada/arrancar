import '../../core/contratos/parcelas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import {
  ContratosEnEspecieDeParcelas,
  ObtenerContratoDeRenta,
} from '../aplicacion/casos-uso/contratos/contratos-de-renta-para-cultivos.js';
import { ObtenerParcelaEnFecha } from '../aplicacion/casos-uso/parcelas/obtener-parcela-en-fecha.js';
import { ObtenerSuperficieCultivable } from '../aplicacion/casos-uso/parcelas/obtener-superficie-cultivable.js';
import type { ConsultasContratos } from '../aplicacion/puertos/contratos.js';
import type { ConsultasParcelas } from '../aplicacion/puertos/consultas-parcelas.js';
import type { ConsultasMediciones } from '../aplicacion/puertos/mediciones.js';
import type { ConsultasUsos } from '../aplicacion/puertos/usos.js';
import type { DependenciasDeSuperficie } from '../aplicacion/superficie-cultivable-de-la-finca.js';
import { RamasDeParcelasDrizzle } from '../infraestructura/persistencia/ramas-de-parcelas.drizzle.js';

const MODULO = 'parcelas';

/** Las órdenes que Parcelas atiende para los módulos de rubro; corren dentro de la transacción de quien pregunta. */
export function atenderOrdenesDeParcelas(
  dependencias: DependenciasDeSuperficie & {
    consultas: ConsultasParcelas;
    consultasDeMediciones: ConsultasMediciones;
    consultasDeUsos: ConsultasUsos;
    consultasDeContratos: ConsultasContratos;
  },
): void {
  const obtenerEnFecha = new ObtenerParcelaEnFecha(dependencias);
  mediador.atender(MODULO, 'parcelas.obtener_parcela_en_fecha', (datos) => obtenerEnFecha.ejecutar(datos));
  const ramas = new RamasDeParcelasDrizzle();
  mediador.atender(MODULO, 'parcelas.rama_de_parcelas', ({ parcelaIds, fecha }) => ramas.de(parcelaIds, fecha));
  const cultivable = new ObtenerSuperficieCultivable(dependencias);
  mediador.atender(MODULO, 'parcelas.superficie_cultivable_de_la_finca', (datos, operador) =>
    cultivable.ejecutar(operador, datos),
  );
  const contratoDeRenta = new ObtenerContratoDeRenta(dependencias);
  const enEspecie = new ContratosEnEspecieDeParcelas(dependencias);
  mediador.atender(MODULO, 'parcelas.obtener_contrato_de_renta', (datos) => contratoDeRenta.ejecutar(datos));
  mediador.atender(MODULO, 'parcelas.contratos_en_especie_de_parcelas', (datos) => enEspecie.ejecutar(datos));
}
