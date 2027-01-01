import Legal from "../legal";

export const metadata = { title: "Termos de Uso | OFFFOOD" };

export default function Termos() {
  return (
    <Legal titulo="Termos de Uso" secoes={[
      ["1. O serviço", "O OFFFOOD é um marketplace que conecta clientes a lojas de Porto Velho - RO. Cada loja é responsável por seus produtos, preços, preparo, entrega e atendimento."],
      ["2. Pedidos e pagamento", "O cliente paga diretamente à loja. O pedido só vale após o aceite ou a confirmação do pagamento. O OFFFOOD não cobra comissão sobre as vendas."],
      ["3. Cadastro de lojas", "Toda loja passa por aprovação. O lojista deve informar dados verdadeiros, manter o cardápio atualizado e cumprir a legislação sanitária, fiscal e de defesa do consumidor."],
      ["4. Créditos pré-pagos", "Cada crédito custa R$ 2,00. Um pedido consome 1 crédito a cada R$ 20,00 ou fração, no mínimo 1 e no máximo 5, debitados apenas na confirmação."],
      ["5. Trote", "Em pedidos pagos na entrega, o lojista pode reportar trote em até 48 horas após a confirmação. Os créditos são estornados se a análise comprovar o trote."],
      ["6. Fundadores e indicações", "As 450 primeiras lojas têm 6 meses sem mensalidade, créditos ilimitados nos 2 primeiros meses e em dobro nas compras do 3º ao 6º, contados da aprovação. Cada loja indicada e aprovada vale 1 crédito, com até 30 resgates por mês. Valores de mensalidade serão informados antes de qualquer cobrança."],
      ["7. Pausa e suspensão", "A assinatura pode ser pausada por até 180 dias. Lojas podem ser suspensas por baixa avaliação, fraude ou descumprimento destes termos, com indicação do motivo."],
      ["8. Direitos do consumidor", "Estes termos não afastam direitos previstos no Código de Defesa do Consumidor."],
      ["9. Contato", "offfood.offfood@gmail.com"],
    ]} />
  );
}
