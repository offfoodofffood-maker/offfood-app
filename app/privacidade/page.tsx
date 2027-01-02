import Legal from "../legal";

export const metadata = { title: "Política de Privacidade | OFFFOOD" };

export default function Privacidade() {
  return (
    <Legal titulo="Política de Privacidade (LGPD)" secoes={[
      ["1. Dados coletados", "De clientes: nome, WhatsApp, endereço de entrega e itens do pedido. Para pagar na entrega, o cliente cria uma conta com CPF, e-mail e senha; o CPF não é mostrado à loja e, havendo trote confirmado, é guardado para bloquear novos pedidos na entrega, mesmo que a conta seja excluída. Na entrega com GPS, a localização do entregador é mostrada ao cliente enquanto o pedido está em rota e apagada ao concluir; para marcar o destino no mapa, o endereço de entrega é consultado no serviço do OpenStreetMap. De lojistas: e-mail, senha (armazenada de forma cifrada), dados e endereço da loja, créditos, pedidos e indicações."],
      ["2. Finalidades e bases legais", "Usamos os dados para processar e entregar pedidos e administrar contas (execução de contrato), prevenir trotes e fraudes (legítimo interesse) e cumprir obrigações legais (Lei nº 13.709/2018, art. 7º)."],
      ["3. Compartilhamento", "Os dados do pedido são enviados à loja escolhida e podem ser vistos pela administração do OFFFOOD. Usamos Supabase (banco de dados, em São Paulo), Vercel (hospedagem, que pode processar dados fora do Brasil) e ViaCEP (consulta do CEP). Não vendemos dados."],
      ["4. Cookies", "Usamos apenas os cookies necessários para manter o login."],
      ["5. Retenção e segurança", "Guardamos os dados pelo tempo necessário às finalidades acima e às obrigações legais, com controle de acesso no banco de dados."],
      ["6. Seus direitos", "Você pode pedir confirmação do tratamento, acesso, correção, anonimização, bloqueio, eliminação, portabilidade, informações sobre compartilhamento e revogação de consentimento (art. 18). Também pode reclamar à ANPD."],
      ["7. Canal de atendimento", "Para exercer seus direitos, escreva para offfood.offfood@gmail.com."],
    ]} />
  );
}
