import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ADVERTENCIAS_DE_CONCEPTOS } from '../../../sugeridos/enlaces-principales.js';
import { ENLACES_SUGERIDOS } from '../../../sugeridos/enlaces.js';
import { NOMENCLATURA_SUGERIDA } from '../../../sugeridos/nomenclatura.js';
import type { EnlaceDto, PropuestaDeEnlaceDto } from '../../dto/enlace.dto.js';
import type { DependenciasDeEnlaces } from './dependencias-de-enlaces.js';

type Usadas = Pick<DependenciasDeEnlaces, 'unidadDeTrabajo' | 'consultas' | 'cuentas' | 'llaves' | 'modulosActivos'>;

/** Las filas de fábrica que una empresa ya configurada no recibió: la de cada concepto de Bancos con nombre. */
const DE_CONCEPTOS = ENLACES_SUGERIDOS.principales.filter(
  ({ rol, llave }) => rol === 'concepto_bancario' && llave !== '',
);

/**
 * «Pago a proveedores» y «Pagos por aplicar» deben ir a la misma cuenta: si la empresa ya eligió la del segundo, se le
 * ofrece esa.
 */
function cuentaYaElegida(enlaces: readonly EnlaceDto[], nombre: string) {
  if (nombre !== 'Pago a proveedores') return null;
  const porAplicar = enlaces.find(({ rol, llave }) => rol === 'pagos_por_aplicar' && !llave);
  if (!porAplicar) return null;
  const { cuentaId, cuentaCodigo, cuentaNombre } = porAplicar;
  return { cuentaId, cuentaCodigo, cuentaNombre };
}

const nombreSugerido = (codigo: string) =>
  NOMENCLATURA_SUGERIDA.find((cuenta) => cuenta['Código'] === codigo)?.['Nombre'];

/**
 * Lo que la propuesta de fábrica enlaza y esta empresa todavía no: se le ofrece, no se cambia solo. Solo sale si el
 * concepto existe sin cuenta propia y la cuenta sugerida es la misma (código y nombre) de su nomenclatura.
 */
export class ProponerEnlaces {
  constructor(private readonly dependencias: Usadas) {}

  ejecutar(operador: Operador): Promise<PropuestaDeEnlaceDto[]> {
    const { unidadDeTrabajo, modulosActivos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (!(await modulosActivos.de(operador)).has('bancos')) return [];
      return this.propuestas(operador);
    });
  }

  private async propuestas(operador: Operador): Promise<PropuestaDeEnlaceDto[]> {
    const { consultas, llaves } = this.dependencias;
    const enlaces = await consultas.listar();
    const enlazadas = new Set(enlaces.filter(({ rol }) => rol === 'concepto_bancario').map(({ llave }) => llave));
    const ofrecidas = (await llaves.de(operador, 'concepto_bancario')).filter(
      ({ activo, llave }) => activo && !enlazadas.has(llave),
    );
    const propuestas: PropuestaDeEnlaceDto[] = [];
    for (const { llave: nombre, cuenta: codigo } of DE_CONCEPTOS) {
      const concepto = ofrecidas.find((ofrecida) => ofrecida.nombre === nombre);
      const cuenta = concepto ? (cuentaYaElegida(enlaces, nombre) ?? (await this.cuentaSugerida(codigo))) : null;
      if (concepto && cuenta) {
        const advertencia = ADVERTENCIAS_DE_CONCEPTOS[nombre] ?? null;
        propuestas.push({
          rol: 'concepto_bancario',
          llave: concepto.llave,
          llaveNombre: nombre,
          ...cuenta,
          advertencia,
        });
      }
    }
    return propuestas.sort((a, b) => a.llaveNombre.localeCompare(b.llaveNombre, 'es'));
  }

  private async cuentaSugerida(codigo: string) {
    const cuenta = await this.dependencias.cuentas.buscarPorCodigo(codigo);
    if (!cuenta?.activo || !cuenta.esDeDetalle) return null;
    const { nombre } = cuenta.instantanea();
    if (nombre !== nombreSugerido(codigo)) return null;
    return { cuentaId: cuenta.id.valor, cuentaCodigo: codigo, cuentaNombre: nombre };
  }
}
