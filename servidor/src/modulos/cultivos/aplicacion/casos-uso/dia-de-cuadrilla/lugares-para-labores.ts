import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  LugaresParaLabores,
  SiembraParaLabores,
} from '../../../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import { DIAS_DE_PREPARACION } from '../../../dominio/datos-de-labor.js';
import { textoDelLugar } from '../../../dominio/labor-del-dia.js';
import type { CicloAbiertoDeLaFinca } from '../../puertos/labores-del-dia.js';
import type { DependenciasDelDia } from './dependencias.js';

const conPreparacion = (fecha: string) =>
  new Date(Date.parse(fecha) + DIAS_DE_PREPARACION * 86_400_000).toISOString().slice(0, 10);

const siembraDe = ({
  cicloId,
  codigo,
  nombre,
  cultivo,
  parcelas,
  cerradaEl,
}: CicloAbiertoDeLaFinca): SiembraParaLabores => ({
  cicloId,
  codigo,
  nombre,
  cultivo,
  texto: textoDelLugar(nombre),
  ...(cerradaEl ? { cerradaEl } : {}),
  parcelas: parcelas.map(({ parcelaId, ...parcela }) => ({
    id: parcelaId,
    ...parcela,
    texto: textoDelLugar(nombre, parcela.nombre),
  })),
});

/** Lo que se puede elegir en «El día de la cuadrilla» en una finca y una fecha. */
export class LugaresDeLasLabores {
  constructor(private readonly dependencias: DependenciasDelDia) {}

  async ejecutar(
    operador: Operador,
    { localidadId, fecha }: { localidadId: string; fecha: string },
  ): Promise<LugaresParaLabores> {
    const { jornales, labores } = this.dependencias;
    const desde = await jornales.rigeDesde(operador);
    if (desde === null || fecha < desde) return { siembras: [], tiposDeLaborEnlazados: [] };
    const tope = conPreparacion(fecha);
    const abiertos = await labores.ciclosParaLaFecha(localidadId, fecha);
    const enlazados = await labores.tiposEnlazados();
    return {
      siembras: abiertos.filter(({ siembraPlaneada }) => siembraPlaneada <= tope).map(siembraDe),
      tiposDeLaborEnlazados: [...enlazados].map(([laborDePlanillaId, { tipoDeLaborId }]) => ({
        tipoDeLaborId,
        laborDePlanillaId,
      })),
    };
  }
}
