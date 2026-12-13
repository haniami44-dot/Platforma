using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace Platforma.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddOffersAndTasks : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "categories",
                columns: table => new
                {
                    CategoryId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "text", nullable: false),
                    Description = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_categories", x => x.CategoryId);
                });

            migrationBuilder.CreateTable(
                name: "offers",
                columns: table => new
                {
                    OfferId = table.Column<Guid>(type: "uuid", nullable: false),
                    EmployerId = table.Column<Guid>(type: "uuid", nullable: false),
                    Title = table.Column<string>(type: "text", nullable: false),
                    Description = table.Column<string>(type: "text", nullable: false),
                    Position = table.Column<string>(type: "text", nullable: false),
                    City = table.Column<string>(type: "text", nullable: false),
                    WorkMode = table.Column<string>(type: "text", nullable: false),
                    WorkDimension = table.Column<string>(type: "text", nullable: false),
                    Status = table.Column<string>(type: "text", nullable: false),
                    ApplicationLimit = table.Column<int>(type: "integer", nullable: true),
                    CategoryId = table.Column<Guid>(type: "uuid", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_offers", x => x.OfferId);
                    table.CheckConstraint("CK_offers_ApplicationLimit", "\"ApplicationLimit\" > 0");
                    table.CheckConstraint("CK_offers_Status", "\"Status\" IN ('Draft', 'Open', 'Closed')");
                    table.ForeignKey(
                        name: "FK_offers_categories_CategoryId",
                        column: x => x.CategoryId,
                        principalTable: "categories",
                        principalColumn: "CategoryId");
                    table.ForeignKey(
                        name: "FK_offers_employers_EmployerId",
                        column: x => x.EmployerId,
                        principalTable: "employers",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "skills",
                columns: table => new
                {
                    SkillId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "text", nullable: false),
                    CategoryId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_skills", x => x.SkillId);
                    table.ForeignKey(
                        name: "FK_skills_categories_CategoryId",
                        column: x => x.CategoryId,
                        principalTable: "categories",
                        principalColumn: "CategoryId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "tasks",
                columns: table => new
                {
                    TaskId = table.Column<Guid>(type: "uuid", nullable: false),
                    OfferId = table.Column<Guid>(type: "uuid", nullable: false),
                    Title = table.Column<string>(type: "text", nullable: false),
                    PreliminaryDescription = table.Column<string>(type: "text", nullable: false),
                    DetailedDescription = table.Column<string>(type: "text", nullable: false),
                    PassThreshold = table.Column<int>(type: "integer", nullable: false),
                    TimeLimitMinutes = table.Column<int>(type: "integer", nullable: false),
                    Deadline = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ResponseFormat = table.Column<string>(type: "jsonb", nullable: false),
                    MaxFileSizeBytes = table.Column<long>(type: "bigint", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_tasks", x => x.TaskId);
                    table.CheckConstraint("CK_tasks_MaxFileSizeBytes", "\"MaxFileSizeBytes\" BETWEEN 1 AND 10485760");
                    table.CheckConstraint("CK_tasks_PassThreshold", "\"PassThreshold\" BETWEEN 0 AND 100");
                    table.CheckConstraint("CK_tasks_TimeLimitMinutes", "\"TimeLimitMinutes\" > 0");
                    table.ForeignKey(
                        name: "FK_tasks_offers_OfferId",
                        column: x => x.OfferId,
                        principalTable: "offers",
                        principalColumn: "OfferId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "rubric_criteria",
                columns: table => new
                {
                    CriterionId = table.Column<Guid>(type: "uuid", nullable: false),
                    TaskId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "text", nullable: false),
                    Description = table.Column<string>(type: "text", nullable: false),
                    Weight = table.Column<int>(type: "integer", nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_rubric_criteria", x => x.CriterionId);
                    table.CheckConstraint("CK_rubric_criteria_Weight", "\"Weight\" BETWEEN 1 AND 100");
                    table.ForeignKey(
                        name: "FK_rubric_criteria_tasks_TaskId",
                        column: x => x.TaskId,
                        principalTable: "tasks",
                        principalColumn: "TaskId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "task_skills",
                columns: table => new
                {
                    TaskId = table.Column<Guid>(type: "uuid", nullable: false),
                    SkillId = table.Column<Guid>(type: "uuid", nullable: false),
                    RequiredLevel = table.Column<int>(type: "integer", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_task_skills", x => new { x.TaskId, x.SkillId });
                    table.CheckConstraint("CK_task_skills_RequiredLevel", "\"RequiredLevel\" BETWEEN 0 AND 3");
                    table.ForeignKey(
                        name: "FK_task_skills_skills_SkillId",
                        column: x => x.SkillId,
                        principalTable: "skills",
                        principalColumn: "SkillId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_task_skills_tasks_TaskId",
                        column: x => x.TaskId,
                        principalTable: "tasks",
                        principalColumn: "TaskId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "criterion_levels",
                columns: table => new
                {
                    CriterionLevelId = table.Column<Guid>(type: "uuid", nullable: false),
                    CriterionId = table.Column<Guid>(type: "uuid", nullable: false),
                    LevelNumber = table.Column<int>(type: "integer", nullable: false),
                    Description = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_criterion_levels", x => x.CriterionLevelId);
                    table.CheckConstraint("CK_criterion_levels_LevelNumber", "\"LevelNumber\" BETWEEN 0 AND 3");
                    table.ForeignKey(
                        name: "FK_criterion_levels_rubric_criteria_CriterionId",
                        column: x => x.CriterionId,
                        principalTable: "rubric_criteria",
                        principalColumn: "CriterionId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.InsertData(
                table: "categories",
                columns: new[] { "CategoryId", "Description", "Name" },
                values: new object[,]
                {
                    { new Guid("c0000000-0000-4000-8000-000000000001"), "Technologie informacyjne", "IT" },
                    { new Guid("c0000000-0000-4000-8000-000000000002"), "Marketing i komunikacja", "Marketing" },
                    { new Guid("c0000000-0000-4000-8000-000000000003"), "Sprzedaż i obsługa klienta", "Sprzedaż" },
                    { new Guid("c0000000-0000-4000-8000-000000000004"), "Zdrowie, uroda i wellness", "Zdrowie i uroda" }
                });

            migrationBuilder.InsertData(
                table: "skills",
                columns: new[] { "SkillId", "CategoryId", "Name" },
                values: new object[,]
                {
                    { new Guid("50000000-0000-4000-8000-000000000001"), new Guid("c0000000-0000-4000-8000-000000000001"), "Python" },
                    { new Guid("50000000-0000-4000-8000-000000000002"), new Guid("c0000000-0000-4000-8000-000000000001"), "C#" },
                    { new Guid("50000000-0000-4000-8000-000000000003"), new Guid("c0000000-0000-4000-8000-000000000001"), ".NET" },
                    { new Guid("50000000-0000-4000-8000-000000000004"), new Guid("c0000000-0000-4000-8000-000000000001"), "Java" },
                    { new Guid("50000000-0000-4000-8000-000000000005"), new Guid("c0000000-0000-4000-8000-000000000001"), "Docker" },
                    { new Guid("50000000-0000-4000-8000-000000000006"), new Guid("c0000000-0000-4000-8000-000000000001"), "SQL" },
                    { new Guid("50000000-0000-4000-8000-000000000007"), new Guid("c0000000-0000-4000-8000-000000000001"), "Excel" },
                    { new Guid("50000000-0000-4000-8000-000000000008"), new Guid("c0000000-0000-4000-8000-000000000001"), "Power BI" },
                    { new Guid("50000000-0000-4000-8000-000000000009"), new Guid("c0000000-0000-4000-8000-000000000002"), "SEO" },
                    { new Guid("50000000-0000-4000-8000-000000000010"), new Guid("c0000000-0000-4000-8000-000000000002"), "Analiza" },
                    { new Guid("50000000-0000-4000-8000-000000000011"), new Guid("c0000000-0000-4000-8000-000000000003"), "CRM" }
                });

            migrationBuilder.CreateIndex(
                name: "IX_categories_Name",
                table: "categories",
                column: "Name",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_criterion_levels_CriterionId_LevelNumber",
                table: "criterion_levels",
                columns: new[] { "CriterionId", "LevelNumber" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_offers_CategoryId",
                table: "offers",
                column: "CategoryId");

            migrationBuilder.CreateIndex(
                name: "IX_offers_EmployerId_CreatedAt",
                table: "offers",
                columns: new[] { "EmployerId", "CreatedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_offers_Status_CreatedAt",
                table: "offers",
                columns: new[] { "Status", "CreatedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_rubric_criteria_TaskId",
                table: "rubric_criteria",
                column: "TaskId");

            migrationBuilder.CreateIndex(
                name: "IX_skills_CategoryId_Name",
                table: "skills",
                columns: new[] { "CategoryId", "Name" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_task_skills_SkillId",
                table: "task_skills",
                column: "SkillId");

            migrationBuilder.CreateIndex(
                name: "IX_tasks_OfferId",
                table: "tasks",
                column: "OfferId",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "criterion_levels");

            migrationBuilder.DropTable(
                name: "task_skills");

            migrationBuilder.DropTable(
                name: "rubric_criteria");

            migrationBuilder.DropTable(
                name: "skills");

            migrationBuilder.DropTable(
                name: "tasks");

            migrationBuilder.DropTable(
                name: "offers");

            migrationBuilder.DropTable(
                name: "categories");
        }
    }
}
