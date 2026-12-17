using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace Platforma.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class ExpandSkillCatalog : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                table: "categories",
                columns: new[] { "CategoryId", "Description", "Name" },
                values: new object[,]
                {
                    { new Guid("c0000000-0000-4000-8000-000000000005"), "Analiza danych, statystyka i uczenie maszynowe", "Analiza danych" },
                    { new Guid("c0000000-0000-4000-8000-000000000006"), "Projektowanie interfejsów i doświadczeń użytkownika", "UX / UI" },
                    { new Guid("c0000000-0000-4000-8000-000000000007"), "Finanse, księgowość i bankowość", "Finanse, księgowość, bankowość" },
                    { new Guid("c0000000-0000-4000-8000-000000000008"), "Języki obce", "Języki obce" },
                    { new Guid("c0000000-0000-4000-8000-000000000009"), "Zarządzanie projektami i praca zespołowa", "Zarządzanie projektami" },
                    { new Guid("c0000000-0000-4000-8000-000000000010"), "Umiejętności przydatne niezależnie od dziedziny", "Skille ogólne" }
                });

            migrationBuilder.InsertData(
                table: "skills",
                columns: new[] { "SkillId", "CategoryId", "Name" },
                values: new object[,]
                {
                    { new Guid("50000000-0000-4000-8000-000000000012"), new Guid("c0000000-0000-4000-8000-000000000001"), "C / C++" },
                    { new Guid("50000000-0000-4000-8000-000000000013"), new Guid("c0000000-0000-4000-8000-000000000001"), "JavaScript / TypeScript" },
                    { new Guid("50000000-0000-4000-8000-000000000014"), new Guid("c0000000-0000-4000-8000-000000000001"), "Spring Boot" },
                    { new Guid("50000000-0000-4000-8000-000000000015"), new Guid("c0000000-0000-4000-8000-000000000001"), "Angular" },
                    { new Guid("50000000-0000-4000-8000-000000000016"), new Guid("c0000000-0000-4000-8000-000000000001"), "React" },
                    { new Guid("50000000-0000-4000-8000-000000000017"), new Guid("c0000000-0000-4000-8000-000000000001"), "PostgreSQL" },
                    { new Guid("50000000-0000-4000-8000-000000000018"), new Guid("c0000000-0000-4000-8000-000000000001"), "Testowanie oprogramowania" },
                    { new Guid("50000000-0000-4000-8000-000000000019"), new Guid("c0000000-0000-4000-8000-000000000001"), "Git" },
                    { new Guid("50000000-0000-4000-8000-000000000020"), new Guid("c0000000-0000-4000-8000-000000000001"), "GitHub / GitLab" },
                    { new Guid("50000000-0000-4000-8000-000000000021"), new Guid("c0000000-0000-4000-8000-000000000001"), "CI/CD" },
                    { new Guid("50000000-0000-4000-8000-000000000022"), new Guid("c0000000-0000-4000-8000-000000000001"), "AWS / Azure" },
                    { new Guid("50000000-0000-4000-8000-000000000023"), new Guid("c0000000-0000-4000-8000-000000000001"), "Kubernetes" },
                    { new Guid("50000000-0000-4000-8000-000000000024"), new Guid("c0000000-0000-4000-8000-000000000001"), "Security" },
                    { new Guid("50000000-0000-4000-8000-000000000046"), new Guid("c0000000-0000-4000-8000-000000000002"), "SEM" },
                    { new Guid("50000000-0000-4000-8000-000000000047"), new Guid("c0000000-0000-4000-8000-000000000002"), "Copywriting" },
                    { new Guid("50000000-0000-4000-8000-000000000048"), new Guid("c0000000-0000-4000-8000-000000000002"), "Social media" },
                    { new Guid("50000000-0000-4000-8000-000000000049"), new Guid("c0000000-0000-4000-8000-000000000002"), "Kampanie marketingowe" },
                    { new Guid("50000000-0000-4000-8000-000000000050"), new Guid("c0000000-0000-4000-8000-000000000002"), "Reklama" },
                    { new Guid("50000000-0000-4000-8000-000000000051"), new Guid("c0000000-0000-4000-8000-000000000003"), "Negocjacje" },
                    { new Guid("50000000-0000-4000-8000-000000000052"), new Guid("c0000000-0000-4000-8000-000000000003"), "Prezentacja produktu" },
                    { new Guid("50000000-0000-4000-8000-000000000053"), new Guid("c0000000-0000-4000-8000-000000000003"), "Obsługa klienta" },
                    { new Guid("50000000-0000-4000-8000-000000000054"), new Guid("c0000000-0000-4000-8000-000000000003"), "Obsługa reklamacji" },
                    { new Guid("50000000-0000-4000-8000-000000000055"), new Guid("c0000000-0000-4000-8000-000000000003"), "Komunikacja" },
                    { new Guid("50000000-0000-4000-8000-000000000056"), new Guid("c0000000-0000-4000-8000-000000000003"), "Salesforce" },
                    { new Guid("50000000-0000-4000-8000-000000000057"), new Guid("c0000000-0000-4000-8000-000000000003"), "HubSpot" },
                    { new Guid("50000000-0000-4000-8000-000000000025"), new Guid("c0000000-0000-4000-8000-000000000005"), "Tableau" },
                    { new Guid("50000000-0000-4000-8000-000000000026"), new Guid("c0000000-0000-4000-8000-000000000005"), "NumPy" },
                    { new Guid("50000000-0000-4000-8000-000000000027"), new Guid("c0000000-0000-4000-8000-000000000005"), "Pandas" },
                    { new Guid("50000000-0000-4000-8000-000000000028"), new Guid("c0000000-0000-4000-8000-000000000005"), "Matplotlib" },
                    { new Guid("50000000-0000-4000-8000-000000000029"), new Guid("c0000000-0000-4000-8000-000000000005"), "Seaborn" },
                    { new Guid("50000000-0000-4000-8000-000000000030"), new Guid("c0000000-0000-4000-8000-000000000005"), "Scipy" },
                    { new Guid("50000000-0000-4000-8000-000000000031"), new Guid("c0000000-0000-4000-8000-000000000005"), "Statsmodels" },
                    { new Guid("50000000-0000-4000-8000-000000000032"), new Guid("c0000000-0000-4000-8000-000000000005"), "Scikit-learn" },
                    { new Guid("50000000-0000-4000-8000-000000000033"), new Guid("c0000000-0000-4000-8000-000000000005"), "TensorFlow / PyTorch" },
                    { new Guid("50000000-0000-4000-8000-000000000034"), new Guid("c0000000-0000-4000-8000-000000000005"), "ML / DL" },
                    { new Guid("50000000-0000-4000-8000-000000000035"), new Guid("c0000000-0000-4000-8000-000000000005"), "AI" },
                    { new Guid("50000000-0000-4000-8000-000000000036"), new Guid("c0000000-0000-4000-8000-000000000006"), "Figma" },
                    { new Guid("50000000-0000-4000-8000-000000000037"), new Guid("c0000000-0000-4000-8000-000000000006"), "Canva" },
                    { new Guid("50000000-0000-4000-8000-000000000038"), new Guid("c0000000-0000-4000-8000-000000000006"), "Adobe Photoshop" },
                    { new Guid("50000000-0000-4000-8000-000000000039"), new Guid("c0000000-0000-4000-8000-000000000006"), "Adobe Illustrator" },
                    { new Guid("50000000-0000-4000-8000-000000000040"), new Guid("c0000000-0000-4000-8000-000000000006"), "Adobe InDesign" },
                    { new Guid("50000000-0000-4000-8000-000000000041"), new Guid("c0000000-0000-4000-8000-000000000006"), "Projektowanie" },
                    { new Guid("50000000-0000-4000-8000-000000000042"), new Guid("c0000000-0000-4000-8000-000000000006"), "Wireframing" },
                    { new Guid("50000000-0000-4000-8000-000000000043"), new Guid("c0000000-0000-4000-8000-000000000006"), "Prototypowanie" },
                    { new Guid("50000000-0000-4000-8000-000000000044"), new Guid("c0000000-0000-4000-8000-000000000006"), "User flow" },
                    { new Guid("50000000-0000-4000-8000-000000000045"), new Guid("c0000000-0000-4000-8000-000000000006"), "Testy użyteczności" },
                    { new Guid("50000000-0000-4000-8000-000000000058"), new Guid("c0000000-0000-4000-8000-000000000007"), "Budżetowanie" },
                    { new Guid("50000000-0000-4000-8000-000000000059"), new Guid("c0000000-0000-4000-8000-000000000007"), "Fakturacja" },
                    { new Guid("50000000-0000-4000-8000-000000000060"), new Guid("c0000000-0000-4000-8000-000000000007"), "Rozliczanie kosztów" },
                    { new Guid("50000000-0000-4000-8000-000000000061"), new Guid("c0000000-0000-4000-8000-000000000007"), "Rachunkowość" },
                    { new Guid("50000000-0000-4000-8000-000000000062"), new Guid("c0000000-0000-4000-8000-000000000007"), "Podatki" },
                    { new Guid("50000000-0000-4000-8000-000000000063"), new Guid("c0000000-0000-4000-8000-000000000007"), "Analiza finansowa" },
                    { new Guid("50000000-0000-4000-8000-000000000064"), new Guid("c0000000-0000-4000-8000-000000000008"), "Angielski" },
                    { new Guid("50000000-0000-4000-8000-000000000065"), new Guid("c0000000-0000-4000-8000-000000000008"), "Niemiecki" },
                    { new Guid("50000000-0000-4000-8000-000000000066"), new Guid("c0000000-0000-4000-8000-000000000008"), "Hiszpański" },
                    { new Guid("50000000-0000-4000-8000-000000000067"), new Guid("c0000000-0000-4000-8000-000000000008"), "Francuski" },
                    { new Guid("50000000-0000-4000-8000-000000000068"), new Guid("c0000000-0000-4000-8000-000000000008"), "Włoski" },
                    { new Guid("50000000-0000-4000-8000-000000000069"), new Guid("c0000000-0000-4000-8000-000000000008"), "Ukraiński" },
                    { new Guid("50000000-0000-4000-8000-000000000070"), new Guid("c0000000-0000-4000-8000-000000000008"), "Rosyjski" },
                    { new Guid("50000000-0000-4000-8000-000000000071"), new Guid("c0000000-0000-4000-8000-000000000009"), "Scrum / Agile" },
                    { new Guid("50000000-0000-4000-8000-000000000072"), new Guid("c0000000-0000-4000-8000-000000000009"), "Jira" },
                    { new Guid("50000000-0000-4000-8000-000000000073"), new Guid("c0000000-0000-4000-8000-000000000009"), "Confluence" },
                    { new Guid("50000000-0000-4000-8000-000000000074"), new Guid("c0000000-0000-4000-8000-000000000009"), "Miro" },
                    { new Guid("50000000-0000-4000-8000-000000000075"), new Guid("c0000000-0000-4000-8000-000000000009"), "Trello" },
                    { new Guid("50000000-0000-4000-8000-000000000076"), new Guid("c0000000-0000-4000-8000-000000000010"), "Analityczne myślenie" },
                    { new Guid("50000000-0000-4000-8000-000000000077"), new Guid("c0000000-0000-4000-8000-000000000010"), "Kreatywność" },
                    { new Guid("50000000-0000-4000-8000-000000000078"), new Guid("c0000000-0000-4000-8000-000000000010"), "Komunikacja pisemna" },
                    { new Guid("50000000-0000-4000-8000-000000000079"), new Guid("c0000000-0000-4000-8000-000000000010"), "Skrupulatność" },
                    { new Guid("50000000-0000-4000-8000-000000000080"), new Guid("c0000000-0000-4000-8000-000000000010"), "Prezentowanie wyników" },
                    { new Guid("50000000-0000-4000-8000-000000000081"), new Guid("c0000000-0000-4000-8000-000000000010"), "Argumentacja" }
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000012"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000013"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000014"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000015"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000016"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000017"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000018"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000019"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000020"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000021"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000022"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000023"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000024"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000025"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000026"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000027"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000028"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000029"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000030"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000031"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000032"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000033"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000034"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000035"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000036"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000037"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000038"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000039"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000040"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000041"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000042"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000043"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000044"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000045"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000046"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000047"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000048"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000049"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000050"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000051"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000052"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000053"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000054"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000055"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000056"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000057"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000058"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000059"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000060"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000061"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000062"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000063"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000064"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000065"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000066"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000067"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000068"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000069"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000070"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000071"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000072"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000073"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000074"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000075"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000076"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000077"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000078"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000079"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000080"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000081"));

            migrationBuilder.DeleteData(
                table: "categories",
                keyColumn: "CategoryId",
                keyValue: new Guid("c0000000-0000-4000-8000-000000000005"));

            migrationBuilder.DeleteData(
                table: "categories",
                keyColumn: "CategoryId",
                keyValue: new Guid("c0000000-0000-4000-8000-000000000006"));

            migrationBuilder.DeleteData(
                table: "categories",
                keyColumn: "CategoryId",
                keyValue: new Guid("c0000000-0000-4000-8000-000000000007"));

            migrationBuilder.DeleteData(
                table: "categories",
                keyColumn: "CategoryId",
                keyValue: new Guid("c0000000-0000-4000-8000-000000000008"));

            migrationBuilder.DeleteData(
                table: "categories",
                keyColumn: "CategoryId",
                keyValue: new Guid("c0000000-0000-4000-8000-000000000009"));

            migrationBuilder.DeleteData(
                table: "categories",
                keyColumn: "CategoryId",
                keyValue: new Guid("c0000000-0000-4000-8000-000000000010"));
        }
    }
}
