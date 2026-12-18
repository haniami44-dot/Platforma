using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Platforma.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class TrimSkillCatalog : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsSelectable",
                table: "skills",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.UpdateData(
                table: "categories",
                keyColumn: "CategoryId",
                keyValue: new Guid("c0000000-0000-4000-8000-000000000003"),
                column: "Name",
                value: "Sprzedaż i obsługa klienta");

            migrationBuilder.UpdateData(
                table: "categories",
                keyColumn: "CategoryId",
                keyValue: new Guid("c0000000-0000-4000-8000-000000000006"),
                column: "Name",
                value: "UX/UI");

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000001"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000002"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000003"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000004"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000005"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000006"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000007"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000008"),
                columns: new[] { "CategoryId", "IsSelectable" },
                values: new object[] { new Guid("c0000000-0000-4000-8000-000000000005"), true });

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000009"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000010"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000011"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000012"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000013"),
                columns: new[] { "IsSelectable", "Name" },
                values: new object[] { true, "JavaScript/TypeScript" });

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000014"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000015"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000016"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000017"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000018"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000019"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000020"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000021"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000022"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000023"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000024"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000025"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000026"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000027"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000028"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000029"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000030"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000031"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000032"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000033"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000034"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000035"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000036"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000037"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000038"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000039"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000040"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000041"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000042"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000043"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000044"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000045"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000046"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000047"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000048"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000049"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000050"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000051"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000052"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000053"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000054"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000055"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000056"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000057"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000058"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000059"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000060"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000061"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000062"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000063"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000064"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000065"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000066"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000067"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000068"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000069"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000070"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000071"),
                columns: new[] { "IsSelectable", "Name" },
                values: new object[] { true, "Scrum/Agile" });

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000072"),
                column: "IsSelectable",
                value: true);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000073"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000074"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000075"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000076"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000077"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000078"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000079"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000080"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000081"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000082"),
                columns: new[] { "IsSelectable", "Name" },
                values: new object[] { true, "Python - analiza danych" });

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000083"),
                column: "IsSelectable",
                value: false);

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000084"),
                column: "IsSelectable",
                value: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsSelectable",
                table: "skills");

            migrationBuilder.UpdateData(
                table: "categories",
                keyColumn: "CategoryId",
                keyValue: new Guid("c0000000-0000-4000-8000-000000000003"),
                column: "Name",
                value: "Sprzedaż");

            migrationBuilder.UpdateData(
                table: "categories",
                keyColumn: "CategoryId",
                keyValue: new Guid("c0000000-0000-4000-8000-000000000006"),
                column: "Name",
                value: "UX / UI");

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000008"),
                column: "CategoryId",
                value: new Guid("c0000000-0000-4000-8000-000000000001"));

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000013"),
                column: "Name",
                value: "JavaScript / TypeScript");

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000071"),
                column: "Name",
                value: "Scrum / Agile");

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000082"),
                column: "Name",
                value: "Python");
        }
    }
}
