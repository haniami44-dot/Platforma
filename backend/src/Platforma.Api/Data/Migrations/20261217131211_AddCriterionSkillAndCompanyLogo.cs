using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Platforma.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddCriterionSkillAndCompanyLogo : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "SkillId",
                table: "rubric_criteria",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "employer_logos",
                columns: table => new
                {
                    EmployerId = table.Column<Guid>(type: "uuid", nullable: false),
                    ContentType = table.Column<string>(type: "text", nullable: false),
                    Bytes = table.Column<byte[]>(type: "bytea", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_employer_logos", x => x.EmployerId);
                    table.ForeignKey(
                        name: "FK_employer_logos_employers_EmployerId",
                        column: x => x.EmployerId,
                        principalTable: "employers",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_rubric_criteria_SkillId",
                table: "rubric_criteria",
                column: "SkillId");

            migrationBuilder.AddForeignKey(
                name: "FK_rubric_criteria_skills_SkillId",
                table: "rubric_criteria",
                column: "SkillId",
                principalTable: "skills",
                principalColumn: "SkillId",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_rubric_criteria_skills_SkillId",
                table: "rubric_criteria");

            migrationBuilder.DropTable(
                name: "employer_logos");

            migrationBuilder.DropIndex(
                name: "IX_rubric_criteria_SkillId",
                table: "rubric_criteria");

            migrationBuilder.DropColumn(
                name: "SkillId",
                table: "rubric_criteria");
        }
    }
}
