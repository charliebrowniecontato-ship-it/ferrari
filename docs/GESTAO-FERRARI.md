# Gestão Ferrari

Entrada: `/gestao/`. A gestão é separada da vitrine e não tem cadastro público. O proprietário administra o catálogo e concede acessos individuais de editor. O primeiro login exige uma nova senha; o proprietário pode redefinir e suspender acessos de editores pelo painel. As credenciais temporárias não são armazenadas pelo painel. Entregue-as em canal privado.

## Catálogo

- Os empreendimentos existentes aparecem no painel. A edição dos dados de gestão não altera valores ou unidades da fonte comercial anterior.
- Um rascunho novo fica privado. Publicar coloca o empreendimento na vitrine e habilita sua ficha. Arquivar o retira da navegação pública sem apagar seus dados para a equipe.
- Use somente imagens e PDFs oficiais. Fotos: JPEG, PNG, WebP, até 10 MB. PDF: até 24 MB.
- Preencha disponibilidade e promoções apenas quando confirmadas. Use “Sem informação” quando o status ainda não tiver sido verificado.
- Edite um empreendimento por vez. Um rascunho de edição de um item legado deixa a vitrine no estado estático original; publique as informações aprovadas para que sejam usadas na vitrine. Alterar um item novo para rascunho o retira da vitrine, e arquivar preserva seu histórico interno.

## Operação

- O projeto de banco e armazenamento é exclusivo da Ferrari, independente da Vinco. As migrações versionadas ficam em `supabase/migrations`; a lógica de autenticação/gestão está em `supabase/functions/ferrari-dashboard`.
- A API Vercel usa cookies de sessão HTTP-only. Não coloque chaves privadas em arquivos estáticos, repositório nem variáveis públicas. O projeto aceita override via `FERRARI_DASHBOARD_URL` (somente servidor).
- A vitrine mantém o catálogo legado em caso de indisponibilidade do serviço; alterações administrativas e novas fichas dependem do serviço ativo. O plano gratuito do provedor pode ser pausado por inatividade. Não habilite serviço pago sem aprovação.
- O painel não envia convites por e-mail nem inclui recuperação por e-mail. A equipe recebe o acesso individual do proprietário; a recuperação da conta proprietária é operacional, pelo responsável da infraestrutura.
