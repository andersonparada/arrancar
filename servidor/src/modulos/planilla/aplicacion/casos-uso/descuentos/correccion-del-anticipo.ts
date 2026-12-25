import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { AnticipoCorrectoInvalido } from '../../../dominio/errores-de-anulacion-por-error.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { DescuentoDto, VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { montoDelAnticipo } from './datos-de-anticipo.js';

/** La entrega real del anticipo que se anula. */
export const fechaDeLaEntrega = (antes: DescuentoDto): string => antes.fechaDePago ?? antes.fechaDeInicio;

const enDiaMesAnio = (iso: string): string => iso.split('-').reverse().join('/');

/**
 * La entrega a la otra persona no puede ser posterior al día en que se registró la original: ese dinero ya constaba como
 * salido, y una fecha posterior sería una entrega nueva (§37.27, 4).
 * @throws AnticipoCorrectoInvalido
 */
export function exigirEntregaNoPosteriorAlRegistro(antes: DescuentoDto, fecha: string): void {
  const tope = antes.diaDeRegistroDeLaEntrega;
  if (!tope || fecha <= tope) return;
  throw new AnticipoCorrectoInvalido(
    `La entrega no puede ser posterior al ${enDiaMesAnio(tope)}, el día en que se registró este anticipo. ` +
      'Si el dinero se entregó después, regístrelo como un anticipo nuevo.',
  );
}

/** Con Bancos activo, el efectivo que vuelve a la caja en libros hay que contarlo y depositarlo (§37.27, 3). */
export const AVISO_DE_EFECTIVO_EN_CAJA: AvisoDePago = {
  codigo: 'efectivo_vuelve_a_la_caja',
  detalle:
    'Cuente el efectivo. Si está, deposítelo y clasifique el depósito contra la caja general de planilla, no como ' +
    'ingreso. Si no está, investigue el faltante.',
};

/** Si salió del dinero guardado, anular ya lo devolvió allí: registrarlo aparte lo contaría dos veces. */
export const AVISO_DE_EFECTIVO_EN_LO_GUARDADO: AvisoDePago = {
  codigo: 'efectivo_vuelve_al_dinero_guardado',
  detalle:
    'El efectivo volvió al dinero guardado de las ventas. Si lo lleva al banco, use «Depositar efectivo»; no lo ' +
    'registre aparte en Bancos.',
};

/** Al responder «no salió», en libros el dinero ya volvió a la caja aunque no aparezca (§37.29, 12). */
export const AVISO_SI_EL_EFECTIVO_NO_ESTA: AvisoDePago = {
  codigo: 'si_no_esta_el_efectivo',
  detalle: 'Si el dinero no está, avise a su contador: en libros ya volvió a la caja',
};

/** Lo mismo cuando había salido del dinero guardado de las ventas. */
export const AVISO_SI_NO_ESTA_EN_LO_GUARDADO: AvisoDePago = {
  codigo: 'si_no_esta_el_efectivo',
  detalle: 'Si el dinero no está, avise a su contador: en libros ya volvió al dinero guardado de las ventas.',
};

/**
 * El anticipo correcto no pasa de lo que se había registrado: un monto mayor sacaría dinero nuevo sin la segunda persona
 * (§37.25, 6). Devuelve los centavos que vuelven a la caja en libros (cero si es igual).
 * @throws AnticipoInvalido o AnticipoCorrectoInvalido
 */
export function diferenciaEnCaja(antes: DescuentoDto, monto: string, vista: VistaDeDescuentos): number {
  const registrado = aCentavos(antes.montoTotal ?? '0');
  const diferencia = registrado - montoDelAnticipo(monto);
  if (diferencia >= 0) return diferencia;
  const tope = vista.verMontos ? `Q${deCentavos(registrado)}, que es lo que se había registrado` : 'lo registrado';
  throw new AnticipoCorrectoInvalido(`No puede pasar de ${tope}. Registre la diferencia como otro anticipo.`);
}

interface Aviso {
  antes: DescuentoDto;
  vista: VistaDeDescuentos;
  diferencia: number;
  anteriorAlInicio: boolean;
  /** El anticipo había salido del dinero guardado de las ventas. */
  delDineroGuardado: boolean;
}

function avisoDeDiferencia({ vista, diferencia, anteriorAlInicio, delDineroGuardado }: Aviso): AvisoDePago[] {
  if (diferencia === 0) return [];
  const cuanto = vista.verMontos ? `Q${deCentavos(diferencia)} vuelven` : 'La diferencia vuelve';
  const apertura = anteriorAlInicio ? ' Pida a su contador que la revise contra la apertura.' : '';
  const destino = delDineroGuardado ? 'al dinero guardado de las ventas' : 'a la caja en libros';
  const detalle = `${cuanto} ${destino}: cuente el efectivo. Si faltan, investigue el faltante.${apertura}`;
  return [{ codigo: 'diferencia_en_caja', detalle }];
}

/** Lo que se avisa del dinero al anular por error: el anticipo anterior al inicio y la diferencia en caja. */
export function avisosDelDinero(
  datos: Omit<Aviso, 'anteriorAlInicio'> & { nombre: string; inicio: string | null },
): AvisoDePago[] {
  const { antes, nombre, inicio } = datos;
  const anteriorAlInicio = inicio !== null && fechaDeLaEntrega(antes) < inicio;
  const delInicio = {
    codigo: 'anticipo_anterior_al_inicio',
    detalle:
      `Este anticipo es anterior al inicio de su contabilidad. A ${nombre} ya no se le descontará. ` +
      'Pida a su contador que revise el saldo de apertura.',
  };
  return [...(anteriorAlInicio ? [delInicio] : []), ...avisoDeDiferencia({ ...datos, anteriorAlInicio })];
}

/** El anticipo cargado por Excel no publica reversa: si su saldo está en la apertura, hay que corregirlo allí. */
export function avisosDelAnticipoCargado(antes: DescuentoDto): AvisoDePago[] {
  if (antes.clase !== 'anticipo' || !antes.fechaDeEntregaAnterior) return [];
  const apertura = 'Si este saldo está en la apertura, su contador debe corregirla.';
  const otra =
    'Si el dinero lo recibió otra persona, cargue su anticipo con el Excel de descuentos, con la fecha real de ' +
    'entrega y lo que todavía debe, y pídale su firma o huella.';
  return [
    { codigo: 'saldo_en_la_apertura', detalle: apertura },
    { codigo: 'cargar_anticipo_de_otra_persona', detalle: otra },
  ];
}
