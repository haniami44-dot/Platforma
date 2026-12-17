using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace Platforma.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AdjustSkillCatalog : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF EXISTS (
                        SELECT 1 FROM offers WHERE "CategoryId" = 'c0000000-0000-4000-8000-000000000004'
                    ) THEN
                        RAISE EXCEPTION 'Nie można usunąć kategorii Zdrowie i uroda: są z nią powiązane oferty.';
                    END IF;
                    IF EXISTS (
                        SELECT 1 FROM skills WHERE "CategoryId" = 'c0000000-0000-4000-8000-000000000004'
                    ) THEN
                        RAISE EXCEPTION 'Nie można usunąć kategorii Zdrowie i uroda: są z nią powiązane skille.';
                    END IF;
                END $$;
                """);

            migrationBuilder.DeleteData(
                table: "categories",
                keyColumn: "CategoryId",
                keyValue: new Guid("c0000000-0000-4000-8000-000000000004"));

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000007"),
                column: "CategoryId",
                value: new Guid("c0000000-0000-4000-8000-000000000005"));

            migrationBuilder.InsertData(
                table: "skills",
                columns: new[] { "SkillId", "CategoryId", "Name" },
                values: new object[,]
                {
                    { new Guid("50000000-0000-4000-8000-000000000082"), new Guid("c0000000-0000-4000-8000-000000000005"), "Python" },
                    { new Guid("50000000-0000-4000-8000-000000000083"), new Guid("c0000000-0000-4000-8000-000000000005"), "SQL" },
                    { new Guid("50000000-0000-4000-8000-000000000084"), new Guid("c0000000-0000-4000-8000-000000000007"), "Excel" }
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000082"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000083"));

            migrationBuilder.DeleteData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000084"));

            migrationBuilder.InsertData(
                table: "categories",
                columns: new[] { "CategoryId", "Description", "Name" },
                values: new object[] { new Guid("c0000000-0000-4000-8000-000000000004"), "Zdrowie, uroda i wellness", "Zdrowie i uroda" });

            migrationBuilder.UpdateData(
                table: "skills",
                keyColumn: "SkillId",
                keyValue: new Guid("50000000-0000-4000-8000-000000000007"),
                column: "CategoryId",
                value: new Guid("c0000000-0000-4000-8000-000000000001"));
        }
    }
}
